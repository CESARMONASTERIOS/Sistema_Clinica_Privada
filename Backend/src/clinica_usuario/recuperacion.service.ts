// Controla quién autoriza, cuántos intentos quedan y cuándo se consume un código.
import {
  Injectable,
  Inject,
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { Pool } from 'pg';
import { BASEDEDATOS, escribir, filas, transaccion } from '../basededatos/basededatos.module';
import { bitacora, huella, ip, revocar, validar, hashClave, nivel, Peticion } from '../comun';
import { RecuperarDto } from './dto/acceso.dto';
import { CorreoService } from './correo.service';

@Injectable()
export class RecuperacionService {
  constructor(
    @Inject(BASEDEDATOS) private db: Pool,
    private correo: CorreoService,
  ) {}

  // Los límites por origen y por cuenta se guardan incluso al reiniciar NestJS.
  private async dentroDelLimite(llave: string, maximo: number) {
    const [fila] = await filas(
      this.db,
      `
      INSERT INTO limites(clave,cantidad,hasta)
      VALUES ($1,1,CURRENT_TIMESTAMP+INTERVAL '10 minutes')
      ON CONFLICT (clave) DO UPDATE SET
        cantidad=CASE WHEN limites.hasta<=CURRENT_TIMESTAMP THEN 1 ELSE limites.cantidad+1 END,
        hasta=CASE WHEN limites.hasta<=CURRENT_TIMESTAMP THEN EXCLUDED.hasta ELSE limites.hasta END
      RETURNING cantidad`,
      [huella(llave)],
    );
    return fila.cantidad <= maximo;
  }

  async solicitar(correo: string, r: Peticion) {
    if (!this.correo.disponible)
      throw new ServiceUnavailableException(
        'El envío de códigos todavía no está configurado.',
      );
    const respuesta = {
      mensaje:
        'Si la cuenta está activa, recibirás el código por correo. Para personal de la clínica, Sistemas debe autorizar primero.',
    };
    if (!(await this.dentroDelLimite('solicitar:' + ip(r), 20)))
      throw new HttpException('Demasiadas solicitudes. Espera diez minutos.', 429);
    if (!(await this.dentroDelLimite('correo:' + correo, 4))) return respuesta;

    await transaccion(this.db, async (c) => {
      const [u] = await filas(
        c,
        'SELECT id,rol FROM usuarios WHERE correo=$1 AND activo FOR UPDATE',
        [correo],
      );
      if (!u) return;
      // Una solicitud repetida no reemplaza una pendiente de aprobación.
      const estado = u.rol === 'Paciente' ? 'Autorizada' : 'Pendiente';
      const pedido = await escribir(
        c,
        `
        INSERT INTO recuperaciones(id,usuario_id,correo,rol,estado,vence)
        VALUES($1,$2,$3,$4,$5,CURRENT_TIMESTAMP+INTERVAL '30 minutes')
        ON CONFLICT(usuario_id) DO UPDATE SET
          id=EXCLUDED.id, correo=EXCLUDED.correo, rol=EXCLUDED.rol,
          estado=EXCLUDED.estado, vence=EXCLUDED.vence, solicitada=CURRENT_TIMESTAMP,
          intentos=0, firma=NULL, autorizada_por=NULL
        WHERE recuperaciones.vence<=CURRENT_TIMESTAMP
          OR (recuperaciones.estado NOT IN ('Pendiente','Autorizada','Enviando')
              AND recuperaciones.solicitada<=CURRENT_TIMESTAMP-INTERVAL '60 seconds')`,
        [randomUUID(), u.id, correo, u.rol, estado],
      );
      if (pedido.rowCount) await bitacora(c, u.id, 'recuperación', 'Solicitud recibida', r);
    });
    // La respuesta pública es la misma para correos conocidos, inactivos o inexistentes.
    return respuesta;
  }

  private exigirSistemas(r: Peticion) {
    if (r.usuario.rol !== 'Administrador' || !r.usuario.sistemas)
      throw new ForbiddenException('Se necesita el permiso de Sistemas.');
  }

  listar(r: Peticion) {
    this.exigirSistemas(r);
    return filas(
      this.db,
      `
      SELECT p.id, u.nombre, u.apellido, u.correo, u.rol, p.estado,
             p.solicitada, p.vence, (u.id=$1) AS propia
      FROM recuperaciones p JOIN usuarios u ON u.id=p.usuario_id
      WHERE u.activo AND u.rol<>'Paciente' AND u.correo=p.correo
        AND p.rol=u.rol AND p.vence>CURRENT_TIMESTAMP
      ORDER BY (p.estado='Pendiente') DESC,p.solicitada DESC`,
      [r.usuario.id],
    );
  }

  async decidir(id: string, aprobar: boolean, r: Peticion) {
    this.exigirSistemas(r);
    return transaccion(this.db, async (c) => {
      // Vuelve a comprobar el permiso dentro de la transacción por si cambió al abrir el panel.
      const [responsable] = await filas(
        c,
        "SELECT id FROM usuarios WHERE id=$1 AND activo AND sistemas AND rol='Administrador' FOR SHARE",
        [r.usuario.id],
      );
      if (!responsable)
        throw new ForbiddenException('El permiso de Sistemas dejó de estar activo.');
      const [p] = await filas(
        c,
        `
        SELECT p.usuario_id FROM recuperaciones p JOIN usuarios u ON u.id=p.usuario_id
        WHERE p.id=$1 AND p.estado='Pendiente' AND p.vence>CURRENT_TIMESTAMP
          AND u.rol<>'Paciente' AND u.rol=p.rol AND u.activo AND u.correo=p.correo
        FOR UPDATE OF p`,
        [id],
      );
      validar(p, 'La solicitud venció o fue atendida por otro responsable.');
      if (p.usuario_id === r.usuario.id)
        throw new ForbiddenException(
          'Otro responsable de Sistemas debe atender tu solicitud.',
        );
      const estado = aprobar ? 'Autorizada' : 'Rechazada';
      await escribir(
        c,
        `
        UPDATE recuperaciones SET estado=$1,autorizada_por=$2,
        vence=CURRENT_TIMESTAMP+INTERVAL '10 minutes' WHERE id=$3`,
        [estado, aprobar ? r.usuario.id : null, id],
      );
      await bitacora(c, r.usuario.id, 'Sistemas', estado + ' · cuenta #' + p.usuario_id, r);
      return { estado };
    });
  }

  async confirmar(dto: RecuperarDto, r: Peticion) {
    if (!(await this.dentroDelLimite('validar:' + ip(r), 30)))
      throw new HttpException('Demasiados intentos. Espera diez minutos.', 429);
    if (!this.correo.disponible)
      throw new ServiceUnavailableException(
        'El envío de códigos todavía no está configurado.',
      );
    validar(
      nivel(dto.clave) !== 'Débil' && Buffer.byteLength(dto.clave) <= 72,
      'Elige una contraseña intermedia o fuerte, de hasta 72 bytes.',
    );
    const correcto = await transaccion(this.db, async (c) => {
      const [u] = await filas(
        c,
        'SELECT id,rol FROM usuarios WHERE correo=$1 AND activo FOR UPDATE',
        [dto.correo],
      );
      if (!u) return false;
      const [p] = await filas(
        c,
        `
        SELECT id,firma FROM recuperaciones
        WHERE usuario_id=$1 AND correo=$2 AND rol=$3 AND estado='Enviada'
          AND vence>clock_timestamp() AND intentos<3 AND firma IS NOT NULL
        FOR UPDATE`,
        [u.id, dto.correo, u.rol],
      );
      if (!p) return false;
      const firma = this.correo.firmar(p.id, dto.codigo);
      if (!timingSafeEqual(Buffer.from(firma, 'hex'), Buffer.from(p.firma, 'hex'))) {
        await escribir(
          c,
          `
          UPDATE recuperaciones SET intentos=intentos+1,
            estado=CASE WHEN intentos=2 THEN 'Agotada' ELSE estado END,
            firma=CASE WHEN intentos=2 THEN NULL ELSE firma END WHERE id=$1`,
          [p.id],
        );
        // El error se comunica después del COMMIT para conservar el intento fallido.
        return false;
      }
      const hash = await hashClave(dto.clave);
      await escribir(
        c,
        `
        UPDATE usuarios SET clave_hash=$1, recuperacion_hash=NULL, bloqueo=NULL, fallos=0 WHERE id=$2`,
        [hash, u.id],
      );
      await escribir(c, "UPDATE recuperaciones SET estado='Usada',firma=NULL WHERE id=$1", [
        p.id,
      ]);
      await revocar(c, u.id, 'restablecimiento de contraseña');
      await bitacora(c, u.id, 'recuperación', 'Contraseña actualizada', r);
      return true;
    });
    validar(
      correcto,
      'Código incorrecto, pendiente o vencido. Revisa el último mensaje recibido.',
    );
    return { mensaje: 'Contraseña actualizada. Ingresa con tu nueva contraseña.' };
  }
}