import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Pool } from 'pg';
import { BASEDEDATOS, filas } from '../basededatos/basededatos.module';
import { huella, Peticion } from '../comun';
export const Publico = () => SetMetadata('publico', true);
// La cookie solo contiene un token aleatorio. Rol y permisos proceden de la base en cada petición.
@Injectable()
export class Seguridad implements CanActivate {
  constructor(
    @Inject(BASEDEDATOS) private db: Pool,
    private reflector: Reflector,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride('publico', [ctx.getHandler(), ctx.getClass()]))
      return true;
    const r = ctx.switchToHttp().getRequest<Peticion>(),
      token = /(?:^|;\s*)clinica_sid=([0-9a-f]{64})(?:;|$)/.exec(r.headers.cookie || '')?.[1];
    if (!token) throw new UnauthorizedException('Inicia sesión.');
    r.sesion = huella(token);
    const [u] = await filas(
      this.db,
      `SELECT u.id,u.nombre,u.apellido,u.correo,u.telefono,u.rol,u.especialidad,u.sistemas FROM sesiones s JOIN usuarios u ON u.id=s.usuario_id
    WHERE s.huella=$1 AND s.vence>CURRENT_TIMESTAMP AND u.activo=TRUE`,
      [r.sesion],
    );
    if (!u) throw new UnauthorizedException('La sesión terminó.');
    r.usuario = u;
    return true;
  }
}