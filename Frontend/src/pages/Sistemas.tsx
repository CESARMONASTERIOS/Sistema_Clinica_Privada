import './Sistemas.css';
import { useEffect } from 'react';
import { api, useLista } from '../api';
import { useTrabajo } from '../contextoTrabajo';
import { Cabecera, EstadoLista, Etiqueta } from '../components/Trabajo';

type Solicitud = {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  rol: string;
  estado: string;
  solicitada: string;
  propia: boolean;
};

// Este permiso está limitado a responsables designados del rol Administrador.
export default function Sistemas() {
  const { u, version, preguntar, refrescar } = useTrabajo();
  const lista = useLista<Solicitud>(u.sistemas ? '/acceso/recuperar/personal' : '', version);
  useEffect(() => {
    const reloj = setInterval(refrescar, 30000);
    return () => clearInterval(reloj);
  }, [refrescar]);

  if (!u.sistemas || u.rol !== 'Administrador') return null;
  function resolver(p: Solicitud, aprobar: boolean) {
    preguntar({
      titulo: aprobar ? 'Autorizar el envío del código' : 'Rechazar solicitud',
      texto: aprobar
        ? 'Confirma que verificaste la identidad de ' +
          p.nombre +
          ' ' +
          p.apellido +
          '. El código se enviará al correo registrado.'
        : 'No se enviará un código a ' + p.correo + '.',
      enviar: () => api.patch('/acceso/recuperar/personal/' + p.id, { aprobar }),
    });
  }

  return (
    <>
      <Cabecera
        titulo="Recuperaciones del personal"
        detalle="Sistemas · Verifica la identidad del solicitante por un canal conocido antes de autorizar."
      >
        <button className="accion" onClick={refrescar}>
          Actualizar lista
        </button>
      </Cabecera>
      <section className="bloque">
        <p>
          Las solicitudes pendientes caducan en 30 minutos. Otro responsable debe atender tu
          propia solicitud.
        </p>
        <EstadoLista {...lista} vacio={!lista.datos.length} />
        {lista.datos.length > 0 && (
          <div className="tabla-wrap tabla-sistemas">
            <table>
              <thead>
                <tr>
                  <th>Personal</th>
                  <th>Solicitada</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {lista.datos.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <b>
                        {p.nombre} {p.apellido}
                      </b>
                      <small>
                        {p.rol} · {p.correo}
                      </small>
                    </td>
                    <td>
                      {new Date(p.solicitada).toLocaleString('es-BO', {
                        timeZone: 'America/La_Paz',
                      })}
                    </td>
                    <td>
                      <Etiqueta valor={p.estado} />
                    </td>
                    <td>
                      {p.estado === 'Pendiente' ? (
                        p.propia ? (
                          'Requiere otro responsable'
                        ) : (
                          <div className="acciones">
                            <button onClick={() => resolver(p, true)}>Autorizar</button>
                            <button onClick={() => resolver(p, false)}>Rechazar</button>
                          </div>
                        )
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}