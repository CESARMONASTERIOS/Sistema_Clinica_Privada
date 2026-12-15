import { api, useLista, type Espacio } from '../api';
import { Cabecera, EstadoLista, Etiqueta } from '../components/Trabajo';
import { useTrabajo } from '../contextoTrabajo';
export type Internacion = {
  id: number;
  estado: string;
  paciente: string;
  medico: string;
  cama?: string;
  ingreso?: string;
  salida?: string;
};
export default function Habitaciones() {
  const { u, version, preguntar } = useTrabajo(),
    admin = u.rol === 'Administrador',
    personal = admin || u.rol === 'Recepción',
    q = useLista<Internacion>('/gestion/internaciones', version),
    e = useLista<Espacio>(personal ? '/gestion/espacios' : '', version);
  const libres = e.datos.filter(
    (x) =>
      x.tipo === 'Cama' &&
      x.habilitado &&
      !q.datos.some((i) => i.cama === x.nombre && i.estado !== 'Cerrada'),
  );
  return (
    <>
      <Cabecera
        titulo={personal ? 'Habitaciones y consultorios' : 'Internaciones'}
        detalle={
          personal
            ? 'Disponibilidad de camas, admisiones y altas.'
            : 'Seguimiento de las internaciones vinculadas a tus atenciones.'
        }
      >
        {admin && (
          <button
            className="accion"
            onClick={() =>
              preguntar({
                titulo: 'Agregar espacio',
                campos: [
                  { k: 'tipo', t: 'Tipo de espacio', opciones: ['Cama', 'Consultorio'] },
                  { k: 'nombre', t: 'Nombre', min: 2, largo: 70 },
                ],
                enviar: (v) => api.post('/gestion/espacios', v),
              })
            }
          >
            ＋ Agregar espacio
          </button>
        )}
      </Cabecera>
      {personal && (
        <section className="bloque">
          <h2>Disponibilidad de espacios</h2>
          <EstadoLista {...e} vacio={!e.datos.length} />
          <div className="espacios">
            {e.datos.map((x) => (
              <div key={x.id}>
                <small>{x.tipo}</small>
                <b>{x.nombre}</b>
                <Etiqueta
                  valor={
                    !x.habilitado
                      ? 'Mantenimiento'
                      : x.tipo === 'Cama' && !libres.some((l) => l.id === x.id)
                        ? 'Ocupada'
                        : 'Habilitado'
                  }
                />
                {admin && (
                  <button
                    onClick={() =>
                      preguntar({
                        titulo: x.habilitado ? 'Poner en mantenimiento' : 'Habilitar espacio',
                        texto: x.nombre,
                        enviar: () =>
                          api.patch('/gestion/espacios/' + x.id, { habilitado: !x.habilitado }),
                      })
                    }
                  >
                    {x.habilitado ? 'Mantenimiento' : 'Habilitar'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="bloque">
        <h2>Registro de internaciones</h2>
        <EstadoLista {...q} vacio={!q.datos.length} />
        {q.datos.map((x) => (
          <article className="ficha" key={x.id}>
            <Etiqueta valor={x.estado} />
            <h3>{x.paciente}</h3>
            <p>
              {x.medico} · {x.cama || 'Pendiente de cama'}
            </p>
            {personal && x.estado === 'Solicitada' && (
              <button
                onClick={() =>
                  preguntar({
                    titulo: 'Asignar cama',
                    campos: [
                      {
                        k: 'camaId',
                        t: 'Cama disponible',
                        opciones: libres.map((c) => ({ v: c.id, t: c.nombre })),
                      },
                    ],
                    enviar: (v) =>
                      api.patch('/gestion/internaciones/' + x.id + '/cama', {
                        camaId: +v.camaId,
                      }),
                  })
                }
              >
                Asignar cama
              </button>
            )}
            {u.rol === 'Médico' && x.estado === 'Internado' && (
              <button
                onClick={() =>
                  preguntar({
                    titulo: 'Indicar alta médica',
                    texto: x.paciente,
                    enviar: () => api.patch('/gestion/internaciones/' + x.id + '/alta'),
                  })
                }
              >
                Indicar alta médica
              </button>
            )}
            {personal && x.estado === 'Alta indicada' && (
              <button
                onClick={() =>
                  preguntar({
                    titulo: 'Registrar salida y liberar cama',
                    texto: x.paciente,
                    enviar: () => api.patch('/gestion/internaciones/' + x.id + '/salida'),
                  })
                }
              >
                Registrar salida
              </button>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
