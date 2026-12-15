import { ConflictException } from '@nestjs/common';
import { Conexion, filas } from '../basededatos/basededatos.module';
import { validar, ahora, fechaOk, hhmm, minutos, uno } from '../comun';
// Solo consultamos las reservas que pueden solaparse. Una oferta vigente también reserva temporalmente su turno.
export async function turnos(
  db: Conexion,
  medicoId: number,
  pacienteId: number,
  fecha: string,
  excepto = 0,
  oferta = 0,
) {
  validar(fechaOk(fecha), 'Fecha inválida.');
  const medico = await uno(
    db,
    `SELECT u.id,u.consultorio_id,u.especialidad,e.habilitado FROM usuarios u JOIN espacios e ON e.id=u.consultorio_id WHERE u.id=$1 AND u.rol='Médico' AND u.activo=TRUE`,
    [medicoId],
  );
  const dia = new Date(fecha + 'T12:00:00Z').getUTCDay() || 7;
  const [h] = await filas(
    db,
    'SELECT inicio,fin,minutos FROM horarios WHERE medico_id=$1 AND dia=$2',
    [medicoId, dia],
  );
  const [ausente] = await filas(
    db,
    "SELECT id FROM solicitudes WHERE tipo='Ausencia' AND estado='Aprobada' AND medico_id=$1 AND $2 BETWEEN desde AND hasta",
    [medicoId, fecha],
  );
  const libres: { hora: string; fin: string }[] = [];
  if (h && medico.habilitado && !ausente) {
    const ocupados = await filas(
      db,
      `SELECT hora,fin FROM citas WHERE fecha=$1 AND id<>$2 AND eliminado_en IS NULL AND (medico_id=$3 OR paciente_id=$4 OR consultorio_id=$5)
 UNION ALL SELECT hora,fin FROM espera WHERE fecha=$6 AND id<>$7 AND estado='Ofrecida' AND (medico_id=$8 OR paciente_id=$9 OR consultorio_id=$10)`,
      [
        fecha,
        excepto,
        medicoId,
        pacienteId,
        medico.consultorio_id,
        fecha,
        oferta,
        medicoId,
        pacienteId,
        medico.consultorio_id,
      ],
    );
    const ahoraLocal = ahora();
    for (let n = minutos(h.inicio); n + h.minutos <= minutos(h.fin); n += h.minutos) {
      const hora = hhmm(n),
        fin = hhmm(n + h.minutos);
      if (
        fecha + ' ' + hora > ahoraLocal &&
        !ocupados.some((o) => hora < o.fin && fin > o.hora)
      )
        libres.push({ hora, fin });
    }
  }
  return { medico, libres };
}
export async function reservarTurno(
  c: Conexion,
  medicoId: number,
  pacienteId: number,
  fecha: string,
  hora: string,
  excepto = 0,
  oferta = 0,
) {
  await uno(c, "SELECT id FROM usuarios WHERE id=$1 AND rol='Paciente' AND activo=TRUE", [
    pacienteId,
  ]);
  const { medico, libres } = await turnos(c, medicoId, pacienteId, fecha, excepto, oferta),
    op = libres.find((x) => x.hora === hora);
  if (!op)
    throw new ConflictException(
      'Turno ocupado o fuera de la disponibilidad. Actualiza la lista.',
    );
  return { fin: op.fin, consultorio: medico.consultorio_id, especialidad: medico.especialidad };
}
