import { useState } from 'react';
import { areas, hoy, useLista, type Medico } from '../api';
import { Cabecera, EstadoLista } from '../components/Trabajo';
import { useTrabajo } from '../contextoTrabajo';
type Total = { medico: string; especialidad: string; estado: string; total: number };
type Evento = {
  id: number;
  correo: string;
  evento: string;
  detalle: string;
  ip: string;
  navegador: string;
  momento: string;
};
// El período inicial incluye tanto atenciones recientes como citas futuras.
function desplazar(fecha: string, dias: number) {
  const f = new Date(fecha + 'T12:00:00Z');
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}
export function Reportes() {
  const { u, version } = useTrabajo(),
    actual = hoy(),
    [desde, setD] = useState(desplazar(actual, -30)),
    [hasta, setH] = useState(desplazar(actual, 30)),
    [area, setA] = useState(''),
    [med, setM] = useState('');
  const filtro = new URLSearchParams({
      desde,
      hasta,
      ...(area ? { especialidad: area } : {}),
      ...(med ? { medicoId: med } : {}),
    }),
    valido = !!desde && !!hasta && desde <= hasta;
  const m = useLista<Medico>(u.rol === 'Administrador' ? '/personas/medicos' : '', version),
    q = useLista<Total>(valido ? '/reportes/resumen?' + filtro : '', version);
  const totales: Record<string, number> = {};
  for (const x of q.datos) totales[x.estado] = (totales[x.estado] || 0) + Number(x.total);
  const max = Math.max(1, ...Object.values(totales)),
    total = Object.values(totales).reduce((a, b) => a + b, 0);
  return (
    <>
      <Cabecera
        titulo="Reportes de citas"
        detalle="El gráfico y el PDF utilizan el mismo período y los mismos filtros."
      >
        {valido && (
          <a className="accion" href={'/api/reportes/citas.pdf?' + filtro}>
            Descargar reporte PDF ↓
          </a>
        )}
      </Cabecera>
      <section className="bloque">
        <div className="filtros">
          <label>
            Desde
            <input type="date" value={desde} onChange={(e) => setD(e.target.value)} />
          </label>
          <label>
            Hasta
            <input
              type="date"
              min={desde}
              value={hasta}
              onChange={(e) => setH(e.target.value)}
            />
          </label>
          <label>
            Especialidad
            <select
              value={area}
              onChange={(e) => {
                setA(e.target.value);
                setM('');
              }}
            >
              <option value="">Todas</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          {u.rol === 'Administrador' && (
            <label>
              Profesional
              <select value={med} onChange={(e) => setM(e.target.value)}>
                <option value="">Todos</option>
                {m.datos
                  .filter((x) => !area || x.especialidad === area)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {!valido && <p className="error">Selecciona un período válido.</p>}
        <div className="subcab">
          <h2>Citas por estado</h2>
          <b>{total} en total</b>
        </div>
        <EstadoLista
          {...q}
          vacio={!q.datos.length}
          texto="No hay citas en el período seleccionado."
        />
        <div aria-label="Gráfico de citas por estado" className="grafico">
          {Object.entries(totales).map(([estado, n]) => (
            <div key={estado}>
              <span>{estado}</span>
              <div className="pista">
                <i style={{ width: (100 * n) / max + '%' }} />
              </div>
              <b>{n}</b>
            </div>
          ))}
        </div>
      </section>
      {q.datos.length > 0 && (
        <section className="bloque">
          <h2>Detalle por profesional</h2>
          <div className="tabla-wrap">
            <table>
              <thead>
                <tr>
                  <th>Profesional</th>
                  <th>Especialidad</th>
                  <th>Estado</th>
                  <th>Citas</th>
                </tr>
              </thead>
              <tbody>
                {q.datos.map((x) => (
                  <tr key={x.medico + x.especialidad + x.estado}>
                    <td>{x.medico}</td>
                    <td>{x.especialidad}</td>
                    <td>{x.estado}</td>
                    <td>{x.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
export function Bitacora() {
  const { version } = useTrabajo(),
    q = useLista<Evento>('/reportes/bitacora', version),
    [evento, setEvento] = useState(''),
    [busca, setB] = useState('');
  const lista = q.datos.filter(
    (e) =>
      (!evento || e.evento === evento) && e.correo.toLowerCase().includes(busca.toLowerCase()),
  );
  return (
    <>
      <Cabecera
        titulo="Bitácora de acceso"
        detalle="Últimos 500 eventos. Fecha y hora de La Paz."
      />
      <section className="bloque">
        <div className="filtros">
          <label>
            Usuario
            <input
              placeholder="Correo electrónico"
              type="search"
              value={busca}
              onChange={(e) => setB(e.target.value)}
            />
          </label>
          <label>
            Evento
            <select value={evento} onChange={(e) => setEvento(e.target.value)}>
              <option value="">Todos</option>
              {Array.from(new Set(['ingreso', 'salida', ...q.datos.map((x) => x.evento)])).map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
        </div>
        <EstadoLista {...q} vacio={!lista.length} />
        <div className="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Usuario</th>
                <th>Evento</th>
                <th>IP y navegador</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((x) => (
                <tr key={x.id}>
                  <td>
                    {new Date(x.momento).toLocaleString('es-BO', {
                      timeZone: 'America/La_Paz',
                    })}
                  </td>
                  <td>{x.correo}</td>
                  <td>
                    {x.evento}
                    <small>{x.detalle}</small>
                  </td>
                  <td>
                    {x.ip}
                    <details>
                      <summary>Navegador</summary>
                      <small>{x.navegador}</small>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
