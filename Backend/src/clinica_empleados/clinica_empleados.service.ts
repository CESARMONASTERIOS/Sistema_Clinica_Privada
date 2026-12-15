import { Inject, Injectable, ConflictException } from '@nestjs/common';
import type { Pool } from 'pg';
import { BASEDEDATOS, filas, escribir, transaccion } from '../basededatos/basededatos.module';
import { Peticion, permitir, uno, validar, secreto, hashClave, bitacora, revocar } from '../comun';
import { CreatePersonaDto, UpdatePersonaDto } from './dto/create-persona.dto';
const CAMPOS =
  'id,nombre,apellido,correo,ci,telefono,rol,activo,especialidad,consultorio_id AS "consultorioId"';
@Injectable()
export class ClinicaEmpleadosService {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  pacientes(r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Recepción');
    return filas(
      this.db,
      'SELECT ' + CAMPOS + " FROM usuarios WHERE rol='Paciente' ORDER BY apellido,nombre",
    );
  }
  todos(r: Peticion) {
    permitir(r.usuario, 'Administrador');
    return filas(this.db, 'SELECT ' + CAMPOS + ' FROM usuarios ORDER BY rol,apellido,nombre');
  }
  medicos() {
    return filas(
      this.db,
      `SELECT u.id,CONCAT(u.nombre,' ',u.apellido) nombre,u.especialidad,e.nombre consultorio,u.consultorio_id AS "consultorioId"
 FROM usuarios u JOIN espacios e ON e.id=u.consultorio_id WHERE u.rol='Médico' AND u.activo=TRUE ORDER BY u.especialidad,u.nombre`,
    );
  }
  async crear(d: CreatePersonaDto, r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Recepción');
    if (r.usuario.rol === 'Recepción')
      validar(d.rol === 'Paciente', 'Recepción solo puede registrar pacientes.');
    validar(d.rol !== 'Paciente' || d.ci, 'Indica el CI del paciente.');
    const clave = 'Cp!' + secreto(9),
      hash = await hashClave(clave);
    try {
      return await transaccion(
        this.db,
        async (c) => {
          if (d.rol === 'Médico') {
            validar(
              d.especialidad && d.consultorioId,
              'Selecciona especialidad y consultorio.',
            );
            await uno(
              c,
              "SELECT id FROM espacios WHERE id=$1 AND tipo='Consultorio' AND habilitado=TRUE",
              [d.consultorioId],
            );
          }
          // El código de recuperación se genera cuando el usuario lo solicita.
          const v = await escribir(
            c,
            `INSERT INTO usuarios (
               nombre, apellido, correo, ci, telefono, rol,
               especialidad, consultorio_id, clave_hash
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING id`,
            [
              d.nombre.trim(),
              d.apellido.trim(),
              d.correo,
              d.ci || null,
              d.telefono || '',
              d.rol,
              d.rol === 'Médico' ? d.especialidad : null,
              d.rol === 'Médico' ? d.consultorioId : null,
              hash,
            ],
          );
          if (d.rol === 'Médico')
            for (let dia = 1; dia <= 5; dia++)
              await escribir(c, "INSERT INTO horarios VALUES($1,$2,'08:00','18:00',30)", [
                v.rows[0].id,
                dia,
              ]);
          await bitacora(
            c,
            r.usuario.id,
            'alta',
            'Usuario #' + v.rows[0].id + ' · ' + d.rol,
            r,
          );
          // Entregamos la contraseña inicial al registrar la cuenta.
          return { id: v.rows[0].id, correo: d.correo, clave };
        },
        true,
      );
    } catch (e) {
      if ((e as { code?: string })?.code === '23505')
        throw new ConflictException('Correo o CI ya registrado.');
      throw e;
    }
  }
  async editar(id: number, d: UpdatePersonaDto, r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Recepción');
    return transaccion(
      this.db,
      async (c) => {
        const u = await uno(c, 'SELECT ' + CAMPOS + ' FROM usuarios WHERE id=$1 FOR UPDATE', [
          id,
        ]);
        const rol = d.rol ?? u.rol;
        if (r.usuario.rol === 'Recepción')
          validar(
            u.rol === 'Paciente' &&
              d.rol === undefined &&
              d.activo === undefined &&
              d.especialidad === undefined &&
              d.consultorioId === undefined,
            'Acción reservada a administración.',
          );
        validar(
          id !== r.usuario.id || ((d.activo ?? true) && rol === u.rol),
          'No puedes quitar tu propio acceso administrativo.',
        );
        // Preservamos las relaciones históricas entre las cuentas, los pacientes y los médicos.
        validar(
          rol === u.rol ||
            (['Administrador', 'Recepción'].includes(u.rol) &&
              ['Administrador', 'Recepción'].includes(rol)),
          'El cambio de rol solo se admite entre personal administrativo.',
        );
        validar(
          rol === 'Médico' || (d.especialidad === undefined && d.consultorioId === undefined),
          'Solo el personal médico tiene especialidad y consultorio.',
        );
        const reasignar =
          d.activo === false ||
          (d.consultorioId !== undefined && d.consultorioId !== u.consultorioId) ||
          (d.especialidad !== undefined && d.especialidad !== u.especialidad);
        if (reasignar) {
          const [v] = await filas(
            c,
            `SELECT
   (SELECT COUNT(*)::int FROM citas WHERE (medico_id=$1 OR paciente_id=$2) AND estado IN ('Pendiente','Confirmada','En sala','En consulta'))+
   (SELECT COUNT(*)::int FROM espera WHERE (medico_id=$3 OR paciente_id=$4) AND estado IN ('Ofrecida','En espera'))+
   (SELECT COUNT(*)::int FROM internaciones WHERE (medico_id=$5 OR paciente_id=$6) AND estado<>'Cerrada') n`,
            [id, id, id, id, id, id],
          );
          validar(
            !Number(v.n),
            'Resuelve primero las citas, solicitudes de espera o internaciones abiertas.',
          );
        }
        if (d.consultorioId !== undefined)
          await uno(
            c,
            "SELECT id FROM espacios WHERE tipo='Consultorio' AND habilitado=TRUE AND id=$1",
            [d.consultorioId],
          );
        await escribir(
          c,
          `UPDATE usuarios SET nombre=$1,apellido=$2,telefono=$3,rol=$4,activo=$5,especialidad=$6,consultorio_id=$7 WHERE id=$8`,
          [
            d.nombre?.trim() ?? u.nombre,
            d.apellido?.trim() ?? u.apellido,
            d.telefono ?? u.telefono,
            rol,
            d.activo ?? u.activo,
            d.especialidad ?? u.especialidad,
            d.consultorioId ?? u.consultorioId,
            id,
          ],
        );
        if (d.activo === false || rol !== u.rol) await revocar(c, id, 'cambio de acceso');
        await bitacora(c, r.usuario.id, 'usuario', 'Actualización de cuenta #' + id, r);
        return { id };
      },
      true,
    );
  }
}
