import { WHATSAPP_RECEPCION } from '../config';
import { useState, type FormEvent } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  api,
  useLista,
  nombre,
  hoy,
  fechaTexto,
  mensaje,
  type Cita,
  type Medico,
  type Persona,
  type Espera,
  areas,
} from '../api';
import { Cabecera, Dialogo, EstadoLista, Etiqueta } from '../components/Trabajo';
import { motivo, useTrabajo } from '../contextoTrabajo';
type Cambio = { id: number; citaId: number; fecha: string; hora: string; motivo: string };
export function Reserva({
  cita,
  oferta,
  cerrar,
}: {
  cita?: Cita;
  oferta?: Espera;
  cerrar: () => void;
}) {
  const { u, version, refrescar, notificar } = useTrabajo(),
    personal = u.rol === 'Administrador' || u.rol === 'Recepción';
  const med = useLista<Medico>('/personas/medicos', version),
    pac = useLista<Persona>(personal && !cita && !oferta ? '/personas/pacientes' : '', version);
  const [area, setArea] = useState(oferta?.especialidad || cita?.especialidad || ''),
    [medico, setMed] = useState(cita ? String(cita.medicoId) : ''),
    [paciente, setPac] = useState(
      String(cita?.pacienteId || oferta?.pacienteId || (u.rol === 'Paciente' ? u.id : '')),
    ),
    [fecha, setFecha] = useState(cita?.fecha && cita.fecha >= hoy() ? cita.fecha : hoy()),
    [seleccion, setSeleccion] = useState({ filtro: '', hora: '' }),
    [razon, setR] = useState(''),
    [error, setE] = useState(''),
    [ocupado, setO] = useState(false),
    [intento, setIntento] = useState(0);
  const query = new URLSearchParams({
    medicoId: medico,
    fecha,
    ...(paciente ? { pacienteId: paciente } : {}),
    ...(cita ? { excepto: String(cita.id) } : {}),
    ...(oferta ? { oferta: String(oferta.id) } : {}),
  });
  const slots = useLista<{ hora: string; fin: string }>(
    medico && fecha && paciente ? '/agenda/turnos?' + query : '',
    version + intento,
  );
  // Una hora solo pertenece a la búsqueda en la que se eligió.
  const filtro = query.toString() + '#' + intento;
  const hora = seleccion.filtro === filtro ? seleccion.hora : '';
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setO(true);
    setE('');
    try {
      const datos = {
        medicoId: +medico,
        fecha,
        hora,
        ...(personal && !oferta ? { pacienteId: +paciente } : {}),
      };
      if (oferta) await api.post('/agenda/espera/' + oferta.id + '/oferta', datos);
      else if (cita) await api.patch('/agenda/citas/' + cita.id, { ...datos, motivo: razon });
      else await api.post('/agenda/citas', datos);
      refrescar();
      notificar(
        oferta
          ? 'Turno ofrecido al paciente.'
          : cita && u.rol === 'Médico'
            ? 'Propuesta enviada al paciente.'
            : 'Cita guardada.',
      );
      cerrar();
    } catch (e) {
      setE(mensaje(e));
      setIntento((i) => i + 1);
    } finally {
      setO(false);
    }
  }
  const titulo = oferta
    ? 'Ofrecer un turno'
    : cita
      ? u.rol === 'Médico'
        ? 'Proponer nuevo horario'
        : 'Reprogramar cita'
      : 'Reservar una cita';
  return (
    <Dialogo titulo={titulo} cerrar={cerrar}>
      {() => (
        <form className="campos" onSubmit={enviar}>
          {personal && !cita && !oferta && (
            <label className="ancho">
              Paciente
              <select value={paciente} onChange={(e) => setPac(e.target.value)} required>
                <option value="">Selecciona un paciente</option>
                {pac.datos
                  .filter((p) => p.activo)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {nombre(p)} · {p.ci}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label className="ancho">
            Especialidad
            <select
              value={area}
              disabled={!!oferta || u.rol === 'Médico'}
              onChange={(e) => {
                setArea(e.target.value);
                setMed('');
              }}
            >
              <option value="">Todas las especialidades</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="ancho">
            Profesional
            <select
              required
              value={medico}
              disabled={u.rol === 'Médico'}
              onChange={(e) => setMed(e.target.value)}
            >
              <option value="">Selecciona un profesional</option>
              {med.datos
                .filter((m) => !area || m.especialidad === area)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} · {m.consultorio}
                  </option>
                ))}
            </select>
          </label>
          <label className="ancho">
            Fecha
            <input
              type="date"
              required
              min={hoy()}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </label>
          <fieldset className="ancho turnos">
            <legend>Turnos disponibles</legend>
            {slots.cargando ? (
              'Consultando…'
            ) : slots.datos.length ? (
              slots.datos.map((s) => (
                <label className={hora === s.hora ? 'elegido' : ''} key={s.hora}>
                  <input
                    type="radio"
                    required
                    name="turno"
                    value={s.hora}
                    checked={hora === s.hora}
                    onChange={() => setSeleccion({ filtro, hora: s.hora })}
                  />
                  {s.hora}
                </label>
              ))
            ) : (
              <small>
                {medico && paciente
                  ? 'No hay turnos disponibles para esta fecha. Prueba otro día o la lista de espera.'
                  : 'Selecciona los datos de la reserva.'}
              </small>
            )}
          </fieldset>
          {cita && (
            <label className="ancho">
              Motivo del cambio
              <textarea
                required
                minLength={3}
                maxLength={200}
                value={razon}
                onChange={(e) => setR(e.target.value)}
              />
            </label>
          )}
          <EstadoLista error={error || med.error || pac.error || slots.error} />
          <button
            className="accion ancho"
            disabled={ocupado || slots.cargando || !slots.datos.some((s) => s.hora === hora)}
          >
            {ocupado ? 'Guardando…' : titulo}
          </button>
        </form>
      )}
    </Dialogo>
  );
}
export default function Citas({ historialId }: { historialId?: number }) {
  const { u, version, preguntar } = useTrabajo(),
    q = useLista<Cita>('/agenda/citas', version),
    cambios = useLista<Cambio>('/agenda/cambios', version);
  const [params, setParams] = useSearchParams();
  const [editar, setEditar] = useState<Cita>(),
    [buscar, setB] = useState(''),
    [estado, setEstado] = useState(''),
    [fecha, setF] = useState('');
  const personal = u.rol === 'Administrador' || u.rol === 'Recepción',
    doctor = u.rol === 'Médico',
    paciente = u.rol === 'Paciente';
  const lista = q.datos.filter(
    (c) =>
      (!historialId || c.pacienteId === historialId) &&
      (!estado || c.estado === estado) &&
      (!fecha || c.fecha === fecha) &&
      (c.paciente + ' ' + c.medico + ' ' + c.especialidad + ' ' + c.id)
        .toLowerCase()
        .includes(buscar.toLowerCase()),
  );
  function transicion(c: Cita, valor: string) {
    preguntar({
      titulo: valor === 'Atendida' ? 'Cerrar consulta' : 'Cambiar a ' + valor,
      texto: c.paciente + ' · ' + c.medico + ' · ' + fechaTexto(c.fecha) + ' ' + c.hora,
      campos:
        valor === 'Atendida'
          ? [
              {
                k: 'resumen',
                t: 'Resumen de atención para el paciente',
                tipo: 'textarea',
                largo: 1500,
              },
              {
                k: 'control',
                t: 'Fecha de control (opcional)',
                tipo: 'date',
                opt: true,
                min: c.fecha,
              },
            ]
          : [],
      enviar: (v) =>
        api.patch('/agenda/citas/' + c.id + '/estado', {
          estado: valor,
          ...(v.resumen ? { resumen: v.resumen } : {}),
          ...(v.control ? { control: v.control } : {}),
        }),
    });
  }
  return (
    <>
      <Cabecera
        titulo={
          historialId
            ? 'Historial de citas'
            : paciente
              ? 'Mis citas'
              : doctor
                ? 'Mi agenda'
                : 'Agenda de citas'
        }
        detalle={
          historialId
            ? 'Atenciones y movimientos del paciente.'
            : 'Consulta el estado de cada turno y sus acciones disponibles.'
        }
      >
        {!doctor && !historialId && (
          <button className="accion" onClick={() => setParams({ nueva: '1' })}>
            ＋ Reservar cita
          </button>
        )}
      </Cabecera>
      {cambios.datos
        .filter((x) => !historialId || lista.some((c) => c.id === x.citaId))
        .map((x) => (
          <div className="ficha" key={x.id}>
            <b>Propuesta de horario · cita #{x.citaId}</b>
            <p>
              {fechaTexto(x.fecha)} · {x.hora} · {x.motivo}
            </p>
            {paciente &&
              [true, false].map((a) => (
                <button
                  key={String(a)}
                  onClick={() =>
                    preguntar({
                      titulo: a ? 'Aceptar propuesta' : 'Rechazar propuesta',
                      enviar: () => api.patch('/agenda/cambios/' + x.id, { aceptar: a }),
                    })
                  }
                >
                  {a ? 'Aceptar' : 'Rechazar'}
                </button>
              ))}
          </div>
        ))}
      <section className="bloque">
        <div className="filtros">
          <label>
            Buscar
            <input
              type="search"
              placeholder="Paciente, médico o cita"
              value={buscar}
              onChange={(e) => setB(e.target.value)}
            />
          </label>
          <label>
            Estado
            <select value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Todos</option>
              {[
                'Pendiente',
                'Confirmada',
                'En sala',
                'En consulta',
                'Atendida',
                'Cancelada',
                'No asistió',
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Fecha
            <input type="date" value={fecha} onChange={(e) => setF(e.target.value)} />
          </label>
        </div>
        <EstadoLista {...q} vacio={!lista.length} texto="No hay citas con estos filtros." />
        {lista.map((c) => (
          <article className="fila-cita" key={c.id}>
            <div className="hora">
              <b>{c.hora}</b>
              <small>{fechaTexto(c.fecha)}</small>
            </div>
            <div className="cita-info">
              <Etiqueta valor={c.estado} />
              <h3>{paciente ? c.especialidad : c.paciente}</h3>
              <p>
                {c.medico} · {c.especialidad} · {c.consultorio} · #{c.id}
              </p>
              {c.motivo && <small>Motivo: {c.motivo}</small>}
              {c.resumen && (
                <p>
                  <b>Resumen de atención:</b> {c.resumen}
                </p>
              )}
              {c.control && <p>Control sugerido: {fechaTexto(c.control)}</p>}
              <div className="acciones">
                {!paciente && c.estado === 'Pendiente' && (
                  <button onClick={() => transicion(c, 'Confirmada')}>Confirmar</button>
                )}
                {u.rol === 'Recepción' && c.estado === 'Confirmada' && c.fecha === hoy() && (
                  <button onClick={() => transicion(c, 'En sala')}>Registrar llegada</button>
                )}
                {doctor && c.estado === 'En sala' && c.fecha === hoy() && (
                  <button onClick={() => transicion(c, 'En consulta')}>Iniciar consulta</button>
                )}
                {doctor && c.estado === 'En consulta' && (
                  <button onClick={() => transicion(c, 'Atendida')}>Cerrar consulta</button>
                )}
                {doctor && ['En consulta', 'Atendida'].includes(c.estado) && (
                  <button
                    onClick={() =>
                      preguntar({
                        titulo: 'Solicitar internación',
                        texto: c.paciente,
                        enviar: () => api.post('/gestion/internaciones', { citaId: c.id }),
                      })
                    }
                  >
                    Solicitar internación
                  </button>
                )}
                {['Pendiente', 'Confirmada'].includes(c.estado) && (
                  <button onClick={() => setEditar(c)}>
                    {doctor ? 'Proponer horario' : 'Reprogramar'}
                  </button>
                )}
                {['Pendiente', 'Confirmada', 'En sala'].includes(c.estado) && (
                  <button
                    className="peligro"
                    onClick={() =>
                      preguntar({
                        titulo: 'Cancelar cita #' + c.id,
                        campos: [motivo],
                        boton: 'Cancelar esta cita',
                        enviar: (v) => api.delete('/agenda/citas/' + c.id, { data: v }),
                      })
                    }
                  >
                    Cancelar cita
                  </button>
                )}
                {['Recepción', 'Médico'].includes(u.rol) &&
                  ['Pendiente', 'Confirmada'].includes(c.estado) &&
                  c.fecha <= hoy() && (
                    <button onClick={() => transicion(c, 'No asistió')}>
                      Registrar inasistencia
                    </button>
                  )}
                {paciente && ['Pendiente', 'Confirmada'].includes(c.estado) && (
                  <a
                    href={
                      'https://wa.me/' +
                      WHATSAPP_RECEPCION.replace(/\D/g, '') +
                      '?text=' +
                      encodeURIComponent(
                        'Hola, quisiera coordinar mi cita #' +
                          c.id +
                          ' del ' +
                          fechaTexto(c.fecha) +
                          ' a las ' +
                          c.hora +
                          '.',
                      )
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Coordinar por WhatsApp
                  </a>
                )}
                {c.estado === 'Atendida' && (
                  <a href={'/api/reportes/constancia/' + c.id}>Constancia PDF</a>
                )}
                {c.estado === 'Confirmada' && (
                  <a href={'/api/reportes/calendario/' + c.id}>Calendario (.ics)</a>
                )}
                {personal && !historialId && (
                  <Link to={'/pacientes/' + c.pacienteId + '/historial'}>
                    Ver historial de citas
                  </Link>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>
      {(editar || (params.has('nueva') && !doctor)) && (
        <Reserva
          cita={editar}
          cerrar={() => {
            setEditar(undefined);
            setParams({});
          }}
        />
      )}
    </>
  );
}
