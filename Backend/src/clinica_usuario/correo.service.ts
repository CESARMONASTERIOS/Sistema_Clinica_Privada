import { Injectable, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { createHmac, randomInt } from 'node:crypto';
import { join } from 'node:path';
import { config } from 'dotenv';
import { createTransport, type Transporter } from 'nodemailer';
import type { Pool } from 'pg';
import { BASEDEDATOS, filas, escribir } from '../basededatos/basededatos.module';

// En desarrollo cargamos las variables del archivo .env.correo.
// Docker proporciona estas variables al iniciar el contenedor.
if (process.env.NODE_ENV !== 'production') {
  config({ path: join(__dirname, '../../../.env.correo'), quiet: true });
}

@Injectable()
export class CorreoService implements OnModuleInit, OnModuleDestroy {
  private transporte?: Transporter;
  private reloj?: NodeJS.Timeout;
  private ocupado = false;

  // Recuperamos las credenciales desde las variables de entorno.
  private readonly remitente = process.env.SMTP_USUARIO?.trim() || '';
  private readonly secreto = process.env.RECUPERACION_SECRETO || '';

  constructor(@Inject(BASEDEDATOS) private db: Pool) {}

  // Configuramos el servicio de correo cuando inicia NestJS.
  onModuleInit() {
    const puerto = Number(process.env.SMTP_PUERTO || 465);
    const clave = process.env.SMTP_CLAVE?.replace(/\s/g, '');

    // Validamos la configuración del correo.
    const puertoValido = Number.isInteger(puerto) && puerto >= 1 && puerto <= 65535;
    const secretoValido = /^[0-9a-f]{64}$/i.test(this.secreto);

    // Si falta configurar Gmail, las demás funciones siguen disponibles.
    if (!this.remitente || !clave || !puertoValido || !secretoValido) {
      console.warn('Revisa las variables de .env.correo y reinicia el backend.');
      return;
    }

    // Configuración de Nodemailer para enviar correos mediante Gmail.
    this.transporte = createTransport({
      host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
      port: puerto,
      secure: puerto === 465,
      requireTLS: true,
      auth: {
        user: this.remitente,
        pass: clave,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    // Revisamos cada segundo si existen solicitudes autorizadas.
    this.reloj = setInterval(() => {
      this.procesar().catch(() => {
        console.error('No se pudo procesar la cola de recuperación.');
      });
    }, 1000);

    this.reloj.unref();
  }

  // Cerramos el servicio cuando se apaga el servidor.
  onModuleDestroy() {
    if (this.reloj) clearInterval(this.reloj);
    this.transporte?.close();
  }

  // Comprobamos si el servicio de correo está configurado.
  get disponible() {
    return !!this.transporte;
  }

  // Generamos una firma para proteger el código de recuperación.
  // La base de datos guarda la firma en lugar del código original.
  firmar(id: string, codigo: string) {
    return createHmac('sha256', Buffer.from(this.secreto, 'hex'))
      .update(id + ':' + codigo)
      .digest('hex');
  }

  // Buscamos una solicitud pendiente de envío.
  // Reservamos la solicitud durante dos minutos para evitar duplicados.
  private async reservarSolicitud() {
    const [solicitud] = await filas(this.db, `
      UPDATE recuperaciones
      SET estado = 'Enviando',
          vence = NOW() + INTERVAL '2 minutes'

      WHERE id = (
        SELECT r.id
        FROM recuperaciones r
        JOIN usuarios u ON u.id = r.usuario_id

        WHERE (
          (r.estado = 'Autorizada' AND r.vence > NOW())

          OR (
            r.estado = 'Enviando'
            AND r.vence <= NOW()
            AND r.solicitada > NOW() - INTERVAL '45 minutes'
          )
        )

        AND u.activo
        AND u.rol = r.rol
        AND u.correo = r.correo

        AND (
          -- Los pacientes reciben directamente el código.
          u.rol = 'Paciente'

          OR EXISTS (
            -- El personal necesita autorización de Sistemas.
            SELECT 1
            FROM usuarios a
            WHERE a.id = r.autorizada_por
              AND a.id <> r.usuario_id
              AND a.activo
              AND a.rol = 'Administrador'
              AND a.sistemas
          )
        )

        ORDER BY r.solicitada
        LIMIT 1
        FOR UPDATE OF r SKIP LOCKED
      )

      RETURNING id, correo, vence::text AS reserva
    `);

    return solicitud;
  }

  // Procesamos las solicitudes de recuperación de contraseña.
  private async procesar() {
    if (this.ocupado || !this.transporte) return;

    this.ocupado = true;

    try {
      const solicitud = await this.reservarSolicitud();

      // Si no existen solicitudes, terminamos el proceso.
      if (!solicitud) return;

      const { id, correo, reserva } = solicitud;

      // Generamos un código aleatorio de seis dígitos.
      // Permitimos códigos que comiencen con cero.
      const codigo = randomInt(1_000_000).toString().padStart(6, '0');

      try {
        // Enviamos el código al correo registrado del usuario.
        await this.transporte.sendMail({
          from: {
            name: 'Clínica Privada',
            address: this.remitente,
          },
          to: {
            name: '',
            address: correo,
          },
          subject: 'Recuperación de acceso a Clínica Privada',
          text: [
            'Tu código de recuperación es ' + codigo + '.',
            'Escríbelo en la pantalla de recuperación de Clínica Privada.',
            'Vence en 10 minutos y solo puedes usarlo una vez.',
            'No compartas el código.',
            'Si no lo solicitaste, ignora este mensaje y avisa a Sistemas.',
          ].join('\n'),
        });

      } catch {
        // Si falla el envío, registramos el estado en PostgreSQL.
        await escribir(this.db, `
          UPDATE recuperaciones
          SET estado = 'Fallida',
              firma = NULL
          WHERE id = $1
            AND estado = 'Enviando'
            AND vence = $2
        `, [id, reserva]);

        console.error(
          'Falló el envío. Desde Backend ejecuta node scripts/correo.cjs --verificar'
        );

        return;
      }

      // Guardamos la firma del código.
      // Los diez minutos comienzan cuando Gmail acepta el mensaje.
      await escribir(this.db, `
        UPDATE recuperaciones
        SET firma = $1,
            estado = 'Enviada',
            vence = NOW() + INTERVAL '10 minutes'
        WHERE id = $2
          AND estado = 'Enviando'
          AND vence = $3
      `, [this.firmar(id, codigo), id, reserva]);

    } finally {
      // Liberamos el servicio para procesar la siguiente solicitud.
      this.ocupado = false;
    }
  }
}