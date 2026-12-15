import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { BASEDEDATOS, escribir, filas, transaccion } from '../basededatos/basededatos.module';
import { permitir, uno, validar, ahora, minutos, fechaOk, bitacora, Peticion } from '../comun';
import { reservarTurno } from '../citas/turnos';
import { avisar, invalidarCambios } from '../citas/citas.service';
import {
  AusenciaDto,
  SolicitarHorarioDto,
  DecisionDto,
  CrearEspacioDto,
} from './dto/gestion.dto';
@Injectable()
export class GestionService {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  horarios(id: number, r: Peticion) {
    permitir(r.usuario, 'Médico', 'Administrador');
    if (r.usuario.rol === 'Médico') validar(id === r.usuario.id, 'Agenda ajena.');
    return filas(
      this.db,
      'SELECT dia,inicio,fin,minutos FROM horarios WHERE medico_id=$1 ORDER BY dia',
      [id],
    );
  }
  solicitudes(r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Médico');
    return filas(
      this.db,
      `SELECT s.*,CONCAT(u.nombre,' ',u.apellido) medico,u.especialidad,
 (SELECT COUNT(*)::int FROM citas c WHERE c.medico_id=s.medico_id AND c.fecha BETWEEN s.desde AND s.hasta AND c.estado IN ('Pendiente','Confirmada','En sala','En consulta')) afectadas
 FROM solicitudes s JOIN usuarios u ON u.id=s.medico_id WHERE ($1='Administrador' OR s.medico_id=$2) ORDER BY s.id DESC`,
      [r.usuario.rol, r.usuario.id],
    );
  }
  async ausencia(d: AusenciaDto, r: Peticion) {
    permitir(r.usuario, 'Médico');
    validar(
      fechaOk(d.desde) &&
        fechaOk(d.hasta) &&
        d.desde <= d.hasta &&
        d.desde >= ahora().slice(0, 10),
      'Revisa el período de ausencia.',
    );
    return transaccion(
      this.db,
      async (c) => {
        const v = await filas(
          c,
          "SELECT id FROM solicitudes WHERE medico_id=$1 AND tipo='Ausencia' AND estado IN ('Pendiente','Aprobada') AND desde<=$2 AND hasta>=$3",
          [r.usuario.id, d.hasta, d.desde],
        );
        validar(!v.length, 'Ya hay una ausencia para este período.');
        return {
          id: (
            await escribir(
              c,
              'INSERT INTO solicitudes(medico_id,desde,hasta,motivo) VALUES($1,$2,$3,$4) RETURNING id',
              [r.usuario.id, d.desde, d.hasta, d.motivo],
            )
          ).rows[0].id,
        };
      },
      true,
    );
  }
  async horario(id: number, d: SolicitarHorarioDto, r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Médico');
    if (r.usuario.rol === 'Médico') validar(id === r.usuario.id, 'Agenda ajena.');
    validar(
      minutos(d.fin) - minutos(d.inicio) >= d.minutos,
      'El horario debe permitir por lo menos un turno.',
    );
    return transaccion(
      this.db,
      async (c) => {
        await uno(c, "SELECT id FROM usuarios WHERE id=$1 AND rol='Médico' AND activo=TRUE", [
          id,
        ]);
        const v = await escribir(
          c,
          `INSERT INTO solicitudes(medico_id,desde,hasta,tipo,dia,inicio,fin,minutos,motivo)
    VALUES($1,$2,$3,'Horario',$4,$5,$6,$7,$8) RETURNING id`,
          [
            id,
            ahora().slice(0, 10),
            ahora().slice(0, 10),
            d.dia,
            d.inicio,
            d.fin,
            d.minutos,
            d.motivo,
          ],
        );
        return { id: v.rows[0].id };
      },
      true,
    );
  }
  async decidir(id: number, d: DecisionDto, r: Peticion) {
    permitir(r.usuario, 'Administrador');
    // La aprobación y TODAS las reasignaciones se confirman en una transacción. Si un turno falla se revierte el conjunto.
    return transaccion(
      this.db,
      async (c) => {
        const s = await uno(
          c,
          "SELECT s.*,u.especialidad FROM solicitudes s JOIN usuarios u ON u.id=s.medico_id WHERE s.id=$1 AND s.estado='Pendiente'",
          [id],
        );
        if (d.aprobar && s.tipo === 'Ausencia') {
          const colas = await filas(
            c,
            "SELECT id FROM espera WHERE estado='Ofrecida' AND medico_id=$1 AND fecha BETWEEN $2 AND $3 AND (fecha + hora)>$4",
            [s.medico_id, s.desde, s.hasta, ahora()],
          );
          validar(!colas.length, 'Resuelve primero las ofertas de turno abiertas del médico.');
          const citas = await filas(
            c,
            "SELECT * FROM citas WHERE medico_id=$1 AND fecha BETWEEN $2 AND $3 AND estado IN ('Pendiente','Confirmada','En sala','En consulta') ORDER BY fecha,hora",
            [s.medico_id, s.desde, s.hasta],
          );
          if (citas.length) {
            validar(
              d.suplenteId && d.suplenteId !== s.medico_id,
              'Elige un médico suplente de la misma especialidad.',
            );
            for (const x of citas) {
              validar(
                ['Pendiente', 'Confirmada'].includes(x.estado),
                'Hay pacientes en atención o en sala. Resuelve esas citas primero.',
              );
              const t = await reservarTurno(
                c,
                d.suplenteId,
                x.paciente_id,
                x.fecha,
                x.hora,
                x.id,
              );
              validar(
                t.especialidad === s.especialidad,
                'La especialidad del suplente debe coincidir.',
              );
              await escribir(
                c,
                "UPDATE citas SET medico_id=$1,consultorio_id=$2,fin=$3,motivo='Reasignación por ausencia médica' WHERE id=$4",
                [d.suplenteId, t.consultorio, t.fin, x.id],
              );
              await invalidarCambios(c, x.id);
              await avisar(
                c,
                x.paciente_id,
                'Cita #' + x.id + ' reasignada por ausencia. Comunicar el nuevo profesional.',
              );
              await bitacora(
                c,
                r.usuario.id,
                'reasignación',
                'Cita #' + x.id + ' · Médico #' + s.medico_id + ' a #' + d.suplenteId,
                r,
              );
            }
          }
        } else if (d.aprobar && s.tipo === 'Horario') {
          const ocupadas = await filas(
            c,
            `SELECT hora,fin FROM citas WHERE medico_id=$1 AND EXTRACT(ISODOW FROM fecha)=$2 AND (fecha + hora)>=$3 AND eliminado_en IS NULL
     UNION ALL SELECT hora,fin FROM espera WHERE medico_id=$4 AND EXTRACT(ISODOW FROM fecha)=$5 AND (fecha + hora)>=$6 AND estado='Ofrecida'`,
            [s.medico_id, s.dia, ahora(), s.medico_id, s.dia, ahora()],
          );
          validar(
            ocupadas.every(
              (x) =>
                x.hora >= s.inicio &&
                x.fin <= s.fin &&
                (minutos(x.hora) - minutos(s.inicio)) % s.minutos === 0 &&
                minutos(x.fin) - minutos(x.hora) === s.minutos,
            ),
            'El cambio afecta reservas existentes. Reprogámalas primero.',
          );
          await escribir(
            c,
            `INSERT INTO horarios VALUES($1,$2,$3,$4,$5) ON CONFLICT (medico_id,dia) DO UPDATE SET inicio=EXCLUDED.inicio,fin=EXCLUDED.fin,minutos=EXCLUDED.minutos`,
            [s.medico_id, s.dia, s.inicio, s.fin, s.minutos],
          );
        }
        const estado = d.aprobar ? 'Aprobada' : 'Rechazada';
        await escribir(c, 'UPDATE solicitudes SET estado=$1 WHERE id=$2', [estado, id]);
        await bitacora(c, r.usuario.id, 'solicitud', s.tipo + ' #' + id + ' · ' + estado, r);
        return { estado };
      },
      true,
    );
  }
  espacios(r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Recepción');
    return filas(
      this.db,
      'SELECT id,nombre,tipo,habilitado FROM espacios ORDER BY tipo,nombre',
    );
  }
  async crearEspacio(d: CrearEspacioDto, r: Peticion) {
    permitir(r.usuario, 'Administrador');
    return transaccion(
      this.db,
      async (c) => {
        const [v] = await filas(c, 'SELECT id FROM espacios WHERE nombre=$1', [
          d.nombre.trim(),
        ]);
        validar(!v, 'Ya existe este espacio.');
        const nuevo = await escribir(
          c,
          'INSERT INTO espacios(nombre,tipo) VALUES($1,$2) RETURNING id',
          [d.nombre.trim(), d.tipo],
        );
        await bitacora(c, r.usuario.id, 'espacio', 'Alta de ' + d.nombre, r);
        return { id: nuevo.rows[0].id };
      },
      true,
    );
  }
  async habilitar(id: number, h: boolean, r: Peticion) {
    permitir(r.usuario, 'Administrador');
    return transaccion(
      this.db,
      async (c) => {
        const e = await uno(c, 'SELECT * FROM espacios WHERE id=$1', [id]);
        if (!h) {
          const [v] = await filas(
            c,
            `SELECT (SELECT COUNT(*)::int FROM citas WHERE consultorio_id=$1 AND estado IN ('Pendiente','Confirmada','En sala','En consulta') AND fecha>=$2)+
  (SELECT COUNT(*)::int FROM espera WHERE consultorio_id=$3 AND estado='Ofrecida' AND (fecha + hora)>$4)+
  (SELECT COUNT(*)::int FROM internaciones WHERE cama_id=$5 AND estado<>'Cerrada') n`,
            [id, ahora().slice(0, 10), id, ahora(), id],
          );
          validar(
            !Number(v.n),
            'Hay citas, ofertas o internaciones asignadas a este espacio. Reasígnalas antes.',
          );
        }
        await escribir(c, 'UPDATE espacios SET habilitado=$1 WHERE id=$2', [h, id]);
        await bitacora(
          c,
          r.usuario.id,
          'espacio',
          e.nombre + ' · ' + (h ? 'Habilitado' : 'Mantenimiento'),
          r,
        );
        return { id };
      },
      true,
    );
  }
  internaciones(r: Peticion) {
    return filas(
      this.db,
      `SELECT i.id,i.estado,i.ingreso,i.salida,i.paciente_id "pacienteId",i.medico_id "medicoId",CONCAT(p.nombre,' ',p.apellido) paciente,CONCAT(m.nombre,' ',m.apellido) medico,e.nombre cama
   FROM internaciones i JOIN usuarios p ON p.id=i.paciente_id JOIN usuarios m ON m.id=i.medico_id LEFT JOIN espacios e ON e.id=i.cama_id
   WHERE ($1 IN ('Administrador','Recepción') OR ($2='Paciente' AND i.paciente_id=$3) OR ($4='Médico' AND i.medico_id=$5)) ORDER BY i.id DESC`,
      [r.usuario.rol, r.usuario.rol, r.usuario.id, r.usuario.rol, r.usuario.id],
    );
  }
  async internar(citaId: number, r: Peticion) {
    permitir(r.usuario, 'Médico');
    return transaccion(
      this.db,
      async (c) => {
        const x = await uno(
          c,
          "SELECT paciente_id FROM citas WHERE id=$1 AND medico_id=$2 AND estado IN ('En consulta','Atendida')",
          [citaId, r.usuario.id],
        );
        const v = await filas(
          c,
          "SELECT id FROM internaciones WHERE paciente_id=$1 AND estado<>'Cerrada'",
          [x.paciente_id],
        );
        validar(!v.length, 'Ya tiene una solicitud de internación activa.');
        const res = await escribir(
          c,
          'INSERT INTO internaciones(paciente_id,medico_id) VALUES($1,$2) RETURNING id',
          [x.paciente_id, r.usuario.id],
        );
        await bitacora(c, r.usuario.id, 'internación', 'Solicitud #' + res.rows[0].id, r);
        return { id: res.rows[0].id };
      },
      true,
    );
  }
  async internacion(id: number, accion: string, cama: number, r: Peticion) {
    permitir(r.usuario, ...(accion === 'alta' ? ['Médico'] : ['Recepción', 'Administrador']));
    return transaccion(
      this.db,
      async (c) => {
        const i = await uno(c, 'SELECT * FROM internaciones WHERE id=$1', [id]);
        if (accion === 'asignar') {
          validar(i.estado === 'Solicitada', 'Ya tiene una cama o está cerrada.');
          await uno(
            c,
            "SELECT id FROM espacios WHERE id=$1 AND tipo='Cama' AND habilitado=TRUE",
            [cama],
          );
          const v = await filas(
            c,
            "SELECT id FROM internaciones WHERE cama_id=$1 AND estado<>'Cerrada'",
            [cama],
          );
          validar(!v.length, 'La cama está ocupada.');
          await escribir(
            c,
            "UPDATE internaciones SET cama_id=$1,estado='Internado',ingreso=CURRENT_TIMESTAMP WHERE id=$2",
            [cama, id],
          );
        } else if (accion === 'alta') {
          validar(
            i.medico_id === r.usuario.id && i.estado === 'Internado',
            'No corresponde indicar alta para esta internación.',
          );
          await escribir(c, "UPDATE internaciones SET estado='Alta indicada' WHERE id=$1", [
            id,
          ]);
        } else {
          validar(i.estado === 'Alta indicada', 'Primero el médico debe indicar el alta.');
          await escribir(
            c,
            "UPDATE internaciones SET estado='Cerrada',salida=CURRENT_TIMESTAMP WHERE id=$1",
            [id],
          );
        }
        await bitacora(c, r.usuario.id, 'internación', accion + ' #' + id, r);
        return { id };
      },
      true,
    );
  }
  incidencias(r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Médico', 'Recepción');
    return filas(
      this.db,
      `SELECT i.*,CONCAT(u.nombre,' ',u.apellido) autor FROM incidencias i JOIN usuarios u ON u.id=i.usuario_id
  WHERE ($1='Administrador' OR i.usuario_id=$2) ORDER BY i.id DESC`,
      [r.usuario.rol, r.usuario.id],
    );
  }
  async incidente(detalle: string, r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Recepción', 'Médico');
    return {
      id: (
        await escribir(
          this.db,
          'INSERT INTO incidencias(usuario_id,detalle) VALUES($1,$2) RETURNING id',
          [r.usuario.id, detalle],
        )
      ).rows[0].id,
    };
  }
  async resolver(id: number, detalle: string, r: Peticion) {
    permitir(r.usuario, 'Administrador');
    return transaccion(this.db, async (c) => {
      const v = await escribir(
        c,
        "UPDATE incidencias SET estado='Resuelta',solucion=$1 WHERE id=$2 AND estado='Abierta'",
        [detalle, id],
      );
      validar(v.rowCount, 'Incidencia no disponible.');
      await bitacora(c, r.usuario.id, 'incidencia', 'Resolución #' + id, r);
      return { id };
    });
  }
  avisos(r: Peticion) {
    permitir(r.usuario, 'Recepción', 'Administrador', 'Paciente');
    return filas(
      this.db,
      `SELECT a.*,CONCAT(u.nombre,' ',u.apellido) paciente,CASE WHEN $1='Paciente' THEN '' ELSE u.telefono END telefono
  FROM avisos a JOIN usuarios u ON u.id=a.paciente_id WHERE ($2<>'Paciente' OR a.paciente_id=$3) ORDER BY a.id DESC`,
      [r.usuario.rol, r.usuario.rol, r.usuario.id],
    );
  }
  async comunicado(id: number, r: Peticion) {
    permitir(r.usuario, 'Recepción', 'Administrador');
    const v = await escribir(
      this.db,
      'UPDATE avisos SET resuelto=TRUE WHERE id=$1 AND resuelto=FALSE',
      [id],
    );
    validar(v.rowCount, 'Aviso ya gestionado.');
    return { id };
  }
}
