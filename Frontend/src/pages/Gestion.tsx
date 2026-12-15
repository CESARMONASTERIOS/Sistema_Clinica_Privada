import { useState } from 'react';
import { api, dias, hoy, fechaTexto, useLista, type Medico, type Cita } from '../api';
import { Cabecera, EstadoLista, Etiqueta } from '../components/Trabajo';
import { useTrabajo, motivo } from '../contextoTrabajo';
export type Solicitud = {
  id: number;
  tipo: string;
  estado: string;
  medico: string;
  medico_id: number;
  especialidad: string;
  motivo: string;
  desde: string;
  hasta: string;
  afectadas: number;
  dia: number;
  inicio: string;
  fin: string;
  minutos: number;
};
type Horario = { dia: number; inicio: string; fin: string; minutos: number };
export function Horarios() {
  const { u, version, preguntar } = useTrabajo(),
    doctor = u.rol === 'Médico';
  const m = useLista<Medico>('/personas/medicos', version),
    [seleccion, setSel] = useState(''),
    id = doctor ? u.id : Number(seleccion || m.datos[0]?.id);
  const horarios = useLista<Horario>(id ? '/gestion/horarios/' + id : '', version),
    q = useLista<Solicitud>('/gestion/solicitudes', version),
    citas = useLista<Cita>('/agenda/citas', version);
  function solicitarHorario() {
    preguntar({
      titulo: 'Solicitar cambio de horario',
      campos: [
        {
          k: 'dia',
          t: 'Día de la semana',
          opciones: dias.slice(1).map((t, i) => ({ v: i + 1, t })),
        },
        { k: 'inicio', t: 'Desde', tipo: 'time', valor: '08:00' },
        { k: 'fin', t: 'Hasta', tipo: 'time', valor: '18:00' },
        {
          k: 'minutos',
          t: 'Duración por cita',
          valor: 30,
          opciones: [15, 20, 30, 45, 60].map((v) => ({ v, t: v + ' minutos' })),
        },
        motivo,
      ],
      enviar: (v) =>
        api.post('/gestion/horarios/' + id, { ...v, dia: +v.dia, minutos: +v.minutos }),
    });
  }
  function decidir(s: Solicitud, si: boolean) {
    const afecta = si && s.tipo === 'Ausencia' && Number(s.afectadas) > 0;
    preguntar({
      titulo: si ? 'Aprobar solicitud' : 'Rechazar solicitud',
      texto: afecta
        ? 'Las ' +
          s.afectadas +
          ' citas se reasignarán al suplente en sus horarios actuales. Si hay un cruce, se conserva la agenda original.'
        : s.medico + ' · ' + s.motivo,
      campos: afecta
        ? [
            {
              k: 'suplente',
              t: 'Suplente de ' + s.especialidad,
              opciones: m.datos
                .filter((x) => x.id !== s.medico_id && x.especialidad === s.especialidad)
                .map((x) => ({ v: x.id, t: x.nombre })),
            },
          ]
        : [],
      enviar: (v) =>
        api.patch('/gestion/solicitudes/' + s.id, {
          aprobar: si,
          ...(v.suplente ? { suplenteId: +v.suplente } : {}),
        }),
    });
  }
  return (
    <>
      <Cabecera
        titulo="Horarios y ausencias"
        detalle="Cada cambio tiene una solicitud y una decisión de administración."
      >
        {doctor && (
          <button
            className="accion"
            onClick={() =>
              preguntar({
                titulo: 'Solicitar ausencia',
                campos: [
                  { k: 'desde', t: 'Primer día', tipo: 'date', min: hoy() },
                  { k: 'hasta', t: 'Último día', tipo: 'date', min: hoy() },
                  motivo,
                ],
                enviar: (v) => api.post('/gestion/ausencias', v),
              })
            }
          >
            Solicitar ausencia
          </button>
        )}
      </Cabecera>
      <section className="bloque">
        <div className="subcab">
          <h2>Horario semanal</h2>
          <button disabled={!id} onClick={solicitarHorario}>
            Cambiar horario
          </button>
        </div>
        {!doctor && (
          <label>
            Profesional
            <select value={id || ''} onChange={(e) => setSel(e.target.value)}>
              {m.datos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nombre} · {v.especialidad}
                </option>
              ))}
            </select>
          </label>
        )}
        <EstadoLista
          {...horarios}
          error={m.error || horarios.error}
          vacio={!horarios.datos.length}
        />
        <div className="horarios">
          {horarios.datos.map((h) => (
            <div key={h.dia}>
              <b>{dias[h.dia]}</b>
              <span>
                {h.inicio} – {h.fin}
              </span>
              <small>{h.minutos} min por cita</small>
            </div>
          ))}
        </div>
      </section>
      <section className="bloque">
        <h2>Solicitudes</h2>
        <EstadoLista {...q} vacio={!q.datos.length} />
        {q.datos.map((s) => (
          <article className="ficha" key={s.id}>
            <Etiqueta valor={s.estado} />
            <h3>
              {s.tipo} · {s.medico}
            </h3>
            <p>
              {s.tipo === 'Ausencia'
                ? fechaTexto(s.desde) + ' al ' + fechaTexto(s.hasta)
                : dias[s.dia] + ' · ' + s.inicio + ' a ' + s.fin + ' · ' + s.minutos + ' min'}
            </p>
            <p>{s.motivo}</p>
            {s.tipo === 'Ausencia' && s.estado === 'Pendiente' && (
              <details>
                <summary>Citas afectadas ({s.afectadas})</summary>
                {citas.datos
                  .filter(
                    (c) =>
                      c.medicoId === s.medico_id &&
                      c.fecha >= s.desde &&
                      c.fecha <= s.hasta &&
                      ['Pendiente', 'Confirmada', 'En sala', 'En consulta'].includes(c.estado),
                  )
                  .map((c) => (
                    <p key={c.id}>
                      {c.paciente} · {fechaTexto(c.fecha)} · {c.hora}
                    </p>
                  ))}
              </details>
            )}
            {!doctor && s.estado === 'Pendiente' && (
              <div className="acciones">
                <button onClick={() => decidir(s, true)}>Aprobar</button>
                <button onClick={() => decidir(s, false)}>Rechazar</button>
              </div>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
export type Incidente = {
  id: number;
  estado: string;
  detalle: string;
  solucion?: string;
  autor: string;
};
export type Aviso = {
  id: number;
  paciente: string;
  telefono: string;
  texto: string;
  resuelto: boolean;
};
export function Incidencias() {
  const { u, version, preguntar } = useTrabajo(),
    q = useLista<Incidente>('/gestion/incidencias', version);
  return (
    <>
      <Cabecera titulo="Incidencias" detalle="Registra los problemas operativos de la clínica.">
        <button
          className="accion"
          onClick={() =>
            preguntar({
              titulo: 'Reportar incidencia',
              campos: [
                {
                  k: 'detalle',
                  t: 'Descripción del problema',
                  tipo: 'textarea',
                  min: 3,
                  largo: 240,
                },
              ],
              enviar: (v) => api.post('/gestion/incidencias', v),
            })
          }
        >
          ＋ Reportar incidencia
        </button>
      </Cabecera>
      <section className="bloque">
        <EstadoLista {...q} vacio={!q.datos.length} />
        {q.datos.map((i) => (
          <article className="ficha" key={i.id}>
            <Etiqueta valor={i.estado} />
            <h3>{i.detalle}</h3>
            <p>
              Reportó {i.autor}
              {i.solucion ? ' · Solución: ' + i.solucion : ''}
            </p>
            {u.rol === 'Administrador' && i.estado === 'Abierta' && (
              <button
                onClick={() =>
                  preguntar({
                    titulo: 'Resolver incidencia',
                    campos: [
                      {
                        k: 'detalle',
                        t: 'Solución aplicada',
                        tipo: 'textarea',
                        min: 3,
                        largo: 240,
                      },
                    ],
                    enviar: (v) => api.patch('/gestion/incidencias/' + i.id, v),
                  })
                }
              >
                Registrar solución
              </button>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
export function Avisos() {
  const { u, version, preguntar } = useTrabajo(),
    q = useLista<Aviso>('/gestion/avisos', version);
  return (
    <>
      <Cabecera
        titulo={u.rol === 'Paciente' ? 'Mis avisos' : 'Avisos a pacientes'}
        detalle="Cambios de agenda y ofertas de turnos."
      />
      <section className="bloque">
        <EstadoLista {...q} vacio={!q.datos.length} />
        {q.datos.map((a) => (
          <article className="ficha" key={a.id}>
            <Etiqueta valor={a.resuelto ? 'Comunicado' : 'Pendiente'} />
            <h3>{a.texto}</h3>
            {u.rol !== 'Paciente' && (
              <>
                <p>
                  {a.paciente} · {a.telefono || 'Sin teléfono registrado'}
                </p>
                {!a.resuelto && (
                  <button
                    onClick={() =>
                      preguntar({
                        titulo: 'Registrar comunicación',
                        texto: 'Confirma que ya informaste el cambio a ' + a.paciente + '.',
                        enviar: () => api.patch('/gestion/avisos/' + a.id),
                      })
                    }
                  >
                    Marcar como comunicado
                  </button>
                )}
              </>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
