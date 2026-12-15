import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { Conexion, escribir, filas } from './basededatos/basededatos.module';
export const ROLES = ['Administrador', 'Recepción', 'Médico', 'Paciente'];
export const AREAS = ['Medicina General', 'Cardiología', 'Pediatría', 'Traumatología'];
export type Usuario = {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: string;
  telefono: string;
  especialidad?: string;
  sistemas?: boolean;
};
export type Peticion = Request & { usuario: Usuario; sesion: string };
export function permitir(u: Usuario, ...roles: string[]) {
  if (!roles.includes(u.rol))
    throw new ForbiddenException('Tu rol no puede realizar esta operación.');
}
export function validar(ok: any, mensaje: string): asserts ok {
  if (!ok) throw new BadRequestException(mensaje);
}
export async function uno(db: Conexion, sql: string, p: any[] = []) {
  const [r] = await filas(db, sql, p);
  if (!r) throw new NotFoundException('Registro no disponible.');
  return r;
}
export const huella = (s: string) => createHash('sha256').update(s).digest('hex');
export const secreto = (n = 16) => randomBytes(n).toString('hex');
export const ip = (r: Request) => r.ip || r.socket.remoteAddress || 'desconocida';
export const navegador = (r: Request) => (r.get('user-agent') || 'desconocido').slice(0, 400);
export function nivel(s: string) {
  const n = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9\s]/].filter((re) => re.test(s)).length;
  return s.length < 8 || n < 2 ? 'Débil' : s.length >= 12 && n >= 3 ? 'Fuerte' : 'Intermedia';
}
export async function hashClave(s: string) {
  validar(
    nivel(s) !== 'Débil' && Buffer.byteLength(s) <= 72,
    'Usa 8 caracteres y dos grupos como mínimo, hasta 72 bytes.',
  );
  return bcrypt.hash(s, 12);
}
export async function bitacora(
  c: Conexion,
  u: number,
  evento: string,
  detalle: string,
  r: Request,
) {
  await escribir(
    c,
    'INSERT INTO bitacora(usuario_id,evento,detalle,ip,navegador,momento) VALUES($1,$2,$3,$4,$5,CURRENT_TIMESTAMP)',
    [u, evento, detalle, ip(r), navegador(r)],
  );
}
// Las consultas usan fecha/hora local de La Paz; las marcas de auditoría se guardan en UTC.
export function ahora() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date())
    .replace(',', '');
}
export function fechaOk(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !isNaN(+d) && d.toISOString().slice(0, 10) === s;
}
export const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
export const hhmm = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
export async function revocar(c: Conexion, id: number, motivo: string) {
  await filas(c, 'SELECT huella FROM sesiones WHERE usuario_id=$1 ORDER BY huella FOR UPDATE', [
    id,
  ]);
  await escribir(
    c,
    `INSERT INTO bitacora(usuario_id,evento,detalle,ip,navegador,momento)
 SELECT usuario_id,'salida',CASE WHEN vence<=CURRENT_TIMESTAMP THEN 'vencimiento' ELSE $1 END,ip,navegador,LEAST(vence,CURRENT_TIMESTAMP) FROM sesiones WHERE usuario_id=$2`,
    [motivo, id],
  );
  await escribir(c, 'DELETE FROM sesiones WHERE usuario_id=$1', [id]);
}