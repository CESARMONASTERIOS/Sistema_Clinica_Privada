import { useState } from 'react';
import { api, areas, nombre, fechaTexto, useLista, type Espera, type Persona } from '../api';
import { Cabecera, EstadoLista, Etiqueta } from '../components/Trabajo';
import { useTrabajo, type Campo } from '../contextoTrabajo';
import { Reserva } from './Citas';
// Una oferta mantiene el turno reservado hasta que el paciente responde o vence su hora.
export default function ListaEspera() {
  const { u, version, preguntar } = useTrabajo(),
    pac = u.rol === 'Paciente',
    q = useLista<Espera>('/agenda/espera', version),
    p = useLista<Persona>(pac ? '' : '/personas/pacientes', version),
    [oferta, setOferta] = useState<Espera>();
  function inscribir() {
    const campos: Campo[] = [
      { k: 'especialidad', t: 'Especialidad solicitada', opciones: areas },
    ];
    if (!pac)
      campos.unshift({
        k: 'pacienteId',
        t: 'Paciente',
        opciones: p.datos.filter((x) => x.activo).map((x) => ({ v: x.id, t: nombre(x) })),
      });
    preguntar({
      titulo: 'Ingresar a la lista de espera',
      campos,
      enviar: (v) =>
        api.post('/agenda/espera', {
          especialidad: v.especialidad,
          ...(pac ? {} : { pacienteId: +v.pacienteId }),
        }),
    });
  }
  return (
    <>
      <Cabecera
        titulo="Lista de espera"
        detalle="Los turnos se ofrecen por especialidad, en orden de inscripción."
      >
        <button className="accion" onClick={inscribir}>
          ＋ Anotarse en espera
        </button>
      </Cabecera>
      <section className="bloque">
        <EstadoLista {...q} error={q.error || p.error} vacio={!q.datos.length} />
        {q.datos.map((x) => (
          <article className="ficha" key={x.id}>
            <Etiqueta valor={x.estado} />
            <h3>
              {x.paciente} · {x.especialidad}
            </h3>
            <p>
              {x.fecha
                ? fechaTexto(x.fecha) + ' · ' + x.hora + ' · ' + x.medico
                : 'Solicitud #' + x.id}
            </p>
            <div className="acciones">
              {!pac &&
                x.estado === 'En espera' &&
                q.datos.find(
                  (y) => y.estado === 'En espera' && y.especialidad === x.especialidad,
                )?.id === x.id && <button onClick={() => setOferta(x)}>Ofrecer turno</button>}
              {pac && x.estado === 'Ofrecida' && (
                <button
                  onClick={() =>
                    preguntar({
                      titulo: 'Aceptar el turno ofrecido',
                      texto: fechaTexto(x.fecha!) + ' · ' + x.hora,
                      enviar: () => api.patch('/agenda/espera/' + x.id, { aceptar: true }),
                    })
                  }
                >
                  Aceptar turno
                </button>
              )}
              {['En espera', 'Ofrecida'].includes(x.estado) && (
                <button
                  onClick={() =>
                    preguntar({
                      titulo: 'Retirar esta solicitud',
                      texto: x.paciente + ' · ' + x.especialidad,
                      enviar: () => api.patch('/agenda/espera/' + x.id, { aceptar: false }),
                    })
                  }
                >
                  Retirar solicitud
                </button>
              )}
            </div>
          </article>
        ))}
      </section>
      {oferta && <Reserva oferta={oferta} cerrar={() => setOferta(undefined)} />}
    </>
  );
}
