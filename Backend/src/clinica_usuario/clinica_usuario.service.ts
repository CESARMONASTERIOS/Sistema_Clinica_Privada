import { Injectable, Inject, ConflictException, HttpException, UnauthorizedException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import type { Pool } from 'pg';
import * as bcrypt from 'bcryptjs';
import * as captcha from 'svg-captcha';
import { randomUUID } from 'node:crypto';
import { BASEDEDATOS, escribir, filas, transaccion } from '../basededatos/basededatos.module';
import { Peticion, validar, huella, secreto, ip, navegador, bitacora, hashClave, nivel } from '../comun';
import { RegistroDto, IngresoDto } from './dto/acceso.dto';

@Injectable()
export class ClinicaUsuarioService implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  private timer: ReturnType<typeof setInterval>;
  async onModuleInit() {
    await this.limpiar();
    this.timer = setInterval(
      () => this.limpiar().catch(() => console.error('Limpieza de sesiones pendiente')),
      60000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  private async limpiar() {
    await transaccion(this.db, async (c) => {
      const vencidas = await filas(
        c,
        'SELECT huella FROM sesiones WHERE vence<=CURRENT_TIMESTAMP ORDER BY huella FOR UPDATE',
      );
      for (const s of vencidas) {
        await escribir(
          c,
          `INSERT INTO bitacora(usuario_id,evento,detalle,ip,navegador,momento)
    SELECT usuario_id,'salida','vencimiento',ip,navegador,vence FROM sesiones WHERE huella=$1`,
          [s.huella],
        );
        await escribir(c, 'DELETE FROM sesiones WHERE huella=$1', [s.huella]);
      }
    });
    await escribir(this.db, 'DELETE FROM captcha WHERE vence<=CURRENT_TIMESTAMP');
    await escribir(this.db, 'DELETE FROM limites WHERE hasta<=CURRENT_TIMESTAMP');
  }
  private async limite(r: Peticion, grupo: string, max: number) {
    const k = huella(ip(r) + '|' + grupo);
    // El contador de este origen se incrementa de manera atómica.
    const [{ cantidad: total }] = await filas(
      this.db,
      `INSERT INTO limites(clave,cantidad,hasta)
       VALUES($1,1,CURRENT_TIMESTAMP + INTERVAL '10 minutes')
       ON CONFLICT (clave) DO UPDATE SET
         cantidad=CASE WHEN limites.hasta<=CURRENT_TIMESTAMP THEN 1 ELSE limites.cantidad+1 END,
         hasta=CASE WHEN limites.hasta<=CURRENT_TIMESTAMP THEN EXCLUDED.hasta ELSE limites.hasta END
       RETURNING cantidad`,
      [k],
    );
    if (total > max) throw new HttpException('Demasiados intentos. Espera diez minutos.', 429);
  }
  async reto(r: Peticion) {
    await this.limite(r, 'imagen', 120);
    const id = randomUUID(),
      x = captcha.create({ size: 5, noise: 2, ignoreChars: '0oO1iIl', background: '#eaf3ff' });
    await escribir(
      this.db,
      `INSERT INTO captcha VALUES($1,$2,CURRENT_TIMESTAMP + INTERVAL '3 minutes')`,
      [id, huella(id + x.text.toLowerCase())],
    );
    return {
      id,
      imagen: 'data:image/svg+xml;base64,' + Buffer.from(x.data).toString('base64'),
    };
  }
  async registrar(d: RegistroDto, r: Peticion) {
    await this.limite(r, 'registro', 20);
    const hash = await hashClave(d.clave);
    try {
      await escribir(
        this.db,
        `INSERT INTO usuarios(nombre,apellido,correo,ci,telefono,rol,clave_hash)
   VALUES($1,$2,$3,$4,$5,'Paciente',$6)`,
        [d.nombre.trim(), d.apellido.trim(), d.correo, d.ci, d.telefono, hash],
      );
    } catch (e) {
      if ((e as { code?: string })?.code === '23505')
        throw new ConflictException('El correo o el CI ya están registrados.');
      throw e;
    }
    return { mensaje: 'Tu cuenta está lista. Ya puedes iniciar sesión.', nivel: nivel(d.clave) };
  }
  async ingresar(d: IngresoDto, r: Peticion) {
    await this.limite(r, 'login', 80);
    // Cada imagen se consume una vez; confirmar la eliminación incluso cuando la respuesta sea errónea.
    const ok = await transaccion(this.db, async (c) => {
      const [v] = await filas(
        c,
        'SELECT huella,vence>CURRENT_TIMESTAMP AS vigente FROM captcha WHERE id=$1 FOR UPDATE',
        [d.reto],
      );
      await escribir(c, 'DELETE FROM captcha WHERE id=$1', [d.reto]);
      return v?.vigente && v.huella === huella(d.reto + d.respuesta.trim().toLowerCase());
    });
    validar(ok, 'El código visual es incorrecto o venció. Copia el nuevo CAPTCHA.');
    const token = secreto(32);
    const resultado = await transaccion(this.db, async (c) => {
      const [u] = await filas(
        c,
        'SELECT *,bloqueo>CURRENT_TIMESTAMP AS bloqueado FROM usuarios WHERE correo=$1 FOR UPDATE',
        [d.correo],
      );
      if (!u || !u.activo) return 401;
      if (u.bloqueado) return 423;
      if (Buffer.byteLength(d.clave) > 72 || !(await bcrypt.compare(d.clave, u.clave_hash))) {
        const n = (u.bloqueo ? 0 : u.fallos) + 1;
        await escribir(
          c,
          `UPDATE usuarios SET fallos=$1,bloqueo=CASE WHEN $2>=3 THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes' ELSE NULL END WHERE id=$3`,
          [n, n, u.id],
        );
        return n >= 3 ? 423 : 401;
      }
      await escribir(c, 'UPDATE usuarios SET fallos=0,bloqueo=NULL WHERE id=$1', [u.id]);
      await escribir(
        c,
        `INSERT INTO sesiones VALUES($1,$2,CURRENT_TIMESTAMP + INTERVAL '8 hours',$3,$4)`,
        [huella(token), u.id, ip(r), navegador(r)],
      );
      await bitacora(c, u.id, 'ingreso', 'Inicio de sesión', r);
      return {
        id: u.id,
        nombre: u.nombre,
        apellido: u.apellido,
        rol: u.rol,
        correo: u.correo,
        telefono: u.telefono,
        especialidad: u.especialidad,
        sistemas: u.rol === 'Administrador' && u.sistemas,
      };
    });
    // Lanzar la excepción después del commit conserva el contador de fallos.
    if (resultado === 423) throw new HttpException('Cuenta bloqueada durante 15 minutos.', 423);
    if (resultado === 401)
      throw new UnauthorizedException('Credenciales incorrectas o cuenta inactiva.');
    return { usuario: resultado, token };
  }
  async salir(r: Peticion) {
    await transaccion(this.db, async (c) => {
      const v = await escribir(c, 'DELETE FROM sesiones WHERE huella=$1', [r.sesion]);
      if (v.rowCount) await bitacora(c, r.usuario.id, 'salida', 'Cierre manual', r);
    });
    return { mensaje: 'Sesión cerrada.' };
  }
  async contacto(telefono: string, r: Peticion) {
    await escribir(this.db, 'UPDATE usuarios SET telefono=$1 WHERE id=$2', [
      telefono,
      r.usuario.id,
    ]);
    return { telefono };
  }
}
