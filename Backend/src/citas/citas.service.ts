import { Injectable, Inject, ForbiddenException } from '@nestjs/common';
import type { Pool } from 'pg';
import {
  BASEDEDATOS,
  filas,
  escribir,
  transaccion,
  Conexion,
} from '../basededatos/basededatos.module';
import { Peticion, permitir, uno, validar, ahora, bitacora, fechaOk } from '../comun';
import { CreateCitaDto, UpdateCitaDto, EstadoDto, EsperaDto } from './dto/create-cita.dto';
import { turnos, reservarTurno } from './turnos';
export const CONSULTA = `SELECT c.id,c.paciente_id "pacienteId",c.medico_id "medicoId",c.fecha,c.hora,c.fin,c.estado,c.motivo,c.control,
 CONCAT(p.nombre,' ',p.apellido) paciente,CONCAT(m.nombre,' ',m.apellido) medico,m.especialidad,e.nombre consultorio`;
const TABLAS =
  ' FROM citas c JOIN usuarios p ON p.id=c.paciente_id JOIN usuarios m ON m.id=c.medico_id JOIN espacios e ON e.id=c.consultorio_id ';
// Para las consultas de detalle se reserva $1 para el identificador de cita.
function alcance(r: Peticion, parametro: '$1' | '$2' = '$1'): [string, number[]] {
  if (r.usuario.rol === 'Paciente') return ['c.paciente_id=' + parametro, [r.usuario.id]];
  if (r.usuario.rol === 'Médico') return ['c.medico_id=' + parametro, [r.usuario.id]];
  return ['TRUE', []];
}
async function cita(c: Conexion, id: number, r: Peticion) {
  const [q, args] = alcance(r, '$2');
  return uno(c, 'SELECT c.* FROM citas c WHERE c.id=$1 AND ' + q, [id, ...args]);
}
export async function avisar(c: Conexion, p: number, texto: string) {
  await escribir(c, 'INSERT INTO avisos(paciente_id,texto) VALUES($1,$2)', [p, texto]);
}
export async function invalidarCambios(c: Conexion, id: number) {
  await escribir(
    c,
    "UPDATE cambios SET estado='Caducada' WHERE cita_id=$1 AND estado='Pendiente'",
    [id],
  );
}
function pac(r: Peticion, id?: number) {
  if (r.usuario.rol === 'Paciente') {
    validar(!id || id === r.usuario.id, 'Solo puedes reservar para ti.');
    return r.usuario.id;
  }
  permitir(r.usuario, 'Administrador', 'Recepción');
  validar(!!id, 'Selecciona un paciente.');
  return id;
}
@Injectable()
export class CitasService {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  listar(r: Peticion) {
    const [q, args] = alcance(r);
    // Una nota clínica solo sale de la API para el paciente o el médico que la escribió.
    const notas = ['Paciente', 'Médico'].includes(r.usuario.rol)
      ? ',c.resumen'
      : ',NULL resumen';
    return filas(
      this.db,
      CONSULTA + notas + TABLAS + ' WHERE ' + q + ' ORDER BY c.fecha DESC,c.hora,c.id',
      args,
    );
  }
  async libres(m: number, fecha: string, p: number, r: Peticion, excepto = 0, oferta = 0) {
    if (r.usuario.rol === 'Médico')
      validar(m === r.usuario.id, 'Consulta únicamente tu agenda.');
    if (excepto) {
      const x = await cita(this.db, excepto, r);
      p = x.paciente_id;
    }
    if (oferta) {
      permitir(r.usuario, 'Administrador', 'Recepción');
      const e = await uno(this.db, 'SELECT paciente_id FROM espera WHERE id=$1', [oferta]);
      p = e.paciente_id;
    }
    if (r.usuario.rol === 'Paciente') p = r.usuario.id;
    const v = await turnos(this.db, m, p || 0, fecha, excepto, oferta);
    return v.libres;
  }
  async crear(d: CreateCitaDto, r: Peticion) {
    const p = pac(r, d.pacienteId);
    return transaccion(
      this.db,
      async (c) => {
        const t = await reservarTurno(c, d.medicoId, p, d.fecha, d.hora);
        const v = await escribir(
          c,
          'INSERT INTO citas(paciente_id,medico_id,consultorio_id,fecha,hora,fin) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
          [p, d.medicoId, t.consultorio, d.fecha, d.hora, t.fin],
        );
        await bitacora(c, r.usuario.id, 'reserva', 'Cita #' + v.rows[0].id, r);
        return { id: v.rows[0].id };
      },
      true,
    );
  }
  async mover(id: number, d: UpdateCitaDto, r: Peticion) {
    return transaccion(
      this.db,
      async (c) => {
        const x = await cita(c, id, r);
        validar(
          ['Pendiente', 'Confirmada'].includes(x.estado),
          'Solo se reprograman citas pendientes o confirmadas.',
        );
        validar(
          !d.pacienteId || d.pacienteId === x.paciente_id,
          'El paciente de la cita no puede cambiar.',
        );
        if (r.usuario.rol === 'Médico')
          validar(d.medicoId === r.usuario.id, 'Únicamente puedes proponer un horario propio.');
        const t = await reservarTurno(c, d.medicoId, x.paciente_id, d.fecha, d.hora, id);
        validar(
          x.fecha !== d.fecha || x.hora !== d.hora || x.medico_id !== d.medicoId,
          'Elige un turno diferente.',
        );
        await invalidarCambios(c, id);
        if (r.usuario.rol === 'Médico') {
          await escribir(
            c,
            'INSERT INTO cambios(cita_id,medico_id,fecha,hora,motivo) VALUES($1,$2,$3,$4,$5)',
            [id, d.medicoId, d.fecha, d.hora, d.motivo],
          );
          await avisar(c, x.paciente_id, 'Propuesta de nuevo horario para la cita #' + id);
        } else {
          await escribir(
            c,
            "UPDATE citas SET medico_id=$1,consultorio_id=$2,fecha=$3,hora=$4,fin=$5,motivo=$6,estado='Pendiente' WHERE id=$7",
            [d.medicoId, t.consultorio, d.fecha, d.hora, t.fin, d.motivo, id],
          );
          if (r.usuario.rol !== 'Paciente')
            await avisar(
              c,
              x.paciente_id,
              'Cita #' + id + ' reprogramada al ' + d.fecha + ' ' + d.hora,
            );
        }
        await bitacora(c, r.usuario.id, 'reprogramación', 'Cita #' + id + ' · ' + d.motivo, r);
        return { id };
      },
      true,
    );
  }
  async cancelar(id: number, motivo: string, r: Peticion) {
    return transaccion(
      this.db,
      async (c) => {
        const x = await cita(c, id, r);
        validar(
          ['Pendiente', 'Confirmada', 'En sala'].includes(x.estado),
          'Esta cita ya está cerrada o en consulta.',
        );
        // Baja lógica: el historial se conserva y el rango horario se libera.
        await escribir(
          c,
          "UPDATE citas SET estado='Cancelada',motivo=$1,eliminado_en=CURRENT_TIMESTAMP WHERE id=$2",
          [motivo, id],
        );
        await invalidarCambios(c, id);
        if (r.usuario.rol !== 'Paciente')
          await avisar(c, x.paciente_id, 'Cita #' + id + ' cancelada.');
        await bitacora(c, r.usuario.id, 'cancelación', 'Cita #' + id + ' · ' + motivo, r);
        return { id };
      },
      true,
    );
  }
  async estado(id: number, d: EstadoDto, r: Peticion) {
    return transaccion(
      this.db,
      async (c) => {
        const x = await cita(c, id, r);
        const pasos: Record<string, [string[], string[]]> = {
          Confirmada: [['Administrador', 'Recepción', 'Médico'], ['Pendiente']],
          'En sala': [['Recepción'], ['Confirmada']],
          'En consulta': [['Médico'], ['En sala']],
          Atendida: [['Médico'], ['En consulta']],
          'No asistió': [
            ['Recepción', 'Médico'],
            ['Pendiente', 'Confirmada'],
          ],
        };
        const [roles, previos] = pasos[d.estado];
        permitir(r.usuario, ...roles);
        validar(previos.includes(x.estado), 'Transición inválida desde ' + x.estado + '.');
        if (['En sala', 'En consulta'].includes(d.estado))
          validar(
            x.fecha === ahora().slice(0, 10),
            'Esta operación corresponde al día de la cita.',
          );
        if (d.estado === 'No asistió')
          validar(x.fecha + ' ' + x.hora <= ahora(), 'El turno todavía no ha empezado.');
        if (d.estado === 'En consulta') {
          const v = await filas(
            c,
            "SELECT id FROM citas WHERE (medico_id=$1 OR paciente_id=$2) AND estado='En consulta'",
            [x.medico_id, x.paciente_id],
          );
          validar(!v.length, 'Termina la consulta abierta antes de iniciar otra.');
        }
        if (d.estado === 'Atendida') {
          validar(d.resumen?.trim(), 'Escribe un resumen de atención.');
          validar(
            !d.control || (fechaOk(d.control) && d.control >= x.fecha),
            'Fecha de control inválida.',
          );
        }
        await escribir(c, 'UPDATE citas SET estado=$1,resumen=$2,control=$3 WHERE id=$4', [
          d.estado,
          d.estado === 'Atendida' ? d.resumen.trim() : x.resumen,
          d.estado === 'Atendida' ? d.control || null : x.control,
          id,
        ]);
        if (!['Pendiente', 'Confirmada'].includes(d.estado)) await invalidarCambios(c, id);
        await bitacora(c, r.usuario.id, 'estado de cita', '#' + id + ' · ' + d.estado, r);
        return { id, estado: d.estado };
      },
      true,
    );
  }
  cambios(r: Peticion) {
    const [q, args] = alcance(r);
    return filas(
      this.db,
      `SELECT a.id,a.fecha,a.hora,a.motivo,a.cita_id "citaId" FROM cambios a JOIN citas c ON c.id=a.cita_id WHERE a.estado='Pendiente' AND ` +
        q,
      args,
    );
  }
  async responderCambio(id: number, aceptar: boolean, r: Peticion) {
    permitir(r.usuario, 'Paciente');
    return transaccion(
      this.db,
      async (c) => {
        const a = await uno(
          c,
          `SELECT a.*,c.paciente_id,c.estado "estadoCita" FROM cambios a JOIN citas c ON c.id=a.cita_id WHERE a.id=$1 AND a.estado='Pendiente' AND c.paciente_id=$2`,
          [id, r.usuario.id],
        );
        if (aceptar) {
          validar(
            ['Pendiente', 'Confirmada'].includes(a.estadoCita),
            'La cita cambió de estado.',
          );
          const t = await reservarTurno(
            c,
            a.medico_id,
            a.paciente_id,
            a.fecha,
            a.hora,
            a.cita_id,
          );
          await escribir(
            c,
            "UPDATE citas SET fecha=$1,hora=$2,fin=$3,consultorio_id=$4,estado='Confirmada',motivo=$5 WHERE id=$6",
            [a.fecha, a.hora, t.fin, t.consultorio, a.motivo, a.cita_id],
          );
        }
        await escribir(c, 'UPDATE cambios SET estado=$1 WHERE id=$2', [
          aceptar ? 'Aceptada' : 'Rechazada',
          id,
        ]);
        await bitacora(c, r.usuario.id, 'respuesta a cambio', 'Cita #' + a.cita_id, r);
        return { id };
      },
      true,
    );
  }
  async espera(r: Peticion) {
    permitir(r.usuario, 'Paciente', 'Administrador', 'Recepción');
    return filas(
      this.db,
      `SELECT w.id,w.paciente_id "pacienteId",CONCAT(u.nombre,' ',u.apellido) paciente,w.especialidad,
 CASE WHEN w.estado='Ofrecida' AND (w.fecha + w.hora)<=$1 THEN 'Vencida' ELSE w.estado END estado,
 w.fecha,w.hora,CONCAT(m.nombre,' ',m.apellido) medico FROM espera w JOIN usuarios u ON u.id=w.paciente_id LEFT JOIN usuarios m ON m.id=w.medico_id
 WHERE ($2<>'Paciente' OR w.paciente_id=$3) ORDER BY w.id`,
      [ahora(), r.usuario.rol, r.usuario.id],
    );
  }
  async inscribir(d: EsperaDto, r: Peticion) {
    const p = pac(r, d.pacienteId);
    return transaccion(
      this.db,
      async (c) => {
        await uno(c, "SELECT id FROM usuarios WHERE id=$1 AND rol='Paciente' AND activo=TRUE", [
          p,
        ]);
        const [v] = await filas(
          c,
          "SELECT id FROM espera WHERE paciente_id=$1 AND especialidad=$2 AND (estado='En espera' OR (estado='Ofrecida' AND (fecha + hora)>$3))",
          [p, d.especialidad, ahora()],
        );
        validar(!v, 'Ya existe una solicitud activa para esta especialidad.');
        return {
          id: (
            await escribir(
              c,
              'INSERT INTO espera(paciente_id,especialidad,creado) VALUES($1,$2,CURRENT_TIMESTAMP) RETURNING id',
              [p, d.especialidad],
            )
          ).rows[0].id,
        };
      },
      true,
    );
  }
  async ofrecer(id: number, d: CreateCitaDto, r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Recepción');
    return transaccion(
      this.db,
      async (c) => {
        const e = await uno(c, "SELECT * FROM espera WHERE id=$1 AND estado='En espera'", [id]);
        const [primero] = await filas(
          c,
          "SELECT id FROM espera WHERE especialidad=$1 AND estado='En espera' ORDER BY id LIMIT 1",
          [e.especialidad],
        );
        validar(
          primero.id === id,
          'Ofrece primero el turno a la persona que lleva más tiempo esperando.',
        );
        const t = await reservarTurno(c, d.medicoId, e.paciente_id, d.fecha, d.hora);
        validar(
          t.especialidad === e.especialidad,
          'La especialidad del médico debe coincidir.',
        );
        await escribir(
          c,
          "UPDATE espera SET medico_id=$1,consultorio_id=$2,fecha=$3,hora=$4,fin=$5,estado='Ofrecida' WHERE id=$6",
          [d.medicoId, t.consultorio, d.fecha, d.hora, t.fin, id],
        );
        await avisar(c, e.paciente_id, 'Oferta de turno: ' + d.fecha + ' ' + d.hora);
        return { id };
      },
      true,
    );
  }
  async respuestaEspera(id: number, aceptar: boolean, r: Peticion) {
    return transaccion(
      this.db,
      async (c) => {
        const e = await uno(c, 'SELECT * FROM espera WHERE id=$1', [id]);
        if (r.usuario.rol === 'Paciente')
          validar(e.paciente_id === r.usuario.id, 'Solicitud ajena.');
        else permitir(r.usuario, 'Recepción', 'Administrador');
        validar(['En espera', 'Ofrecida'].includes(e.estado), 'Solicitud cerrada.');
        if (aceptar) {
          permitir(r.usuario, 'Paciente');
          validar(e.estado === 'Ofrecida', 'Todavía no se ha ofrecido un turno.');
          const t = await reservarTurno(c, e.medico_id, e.paciente_id, e.fecha, e.hora, 0, id);
          await escribir(
            c,
            "INSERT INTO citas(paciente_id,medico_id,consultorio_id,fecha,hora,fin,estado) VALUES($1,$2,$3,$4,$5,$6,'Confirmada') RETURNING id",
            [e.paciente_id, e.medico_id, t.consultorio, e.fecha, e.hora, t.fin],
          );
        }
        await escribir(c, 'UPDATE espera SET estado=$1 WHERE id=$2', [
          aceptar ? 'Aceptada' : 'Retirada',
          id,
        ]);
        await bitacora(
          c,
          r.usuario.id,
          'lista de espera',
          '#' + id + ' · ' + (aceptar ? 'aceptada' : 'retirada'),
          r,
        );
        return { id };
      },
      true,
    );
  }
}
