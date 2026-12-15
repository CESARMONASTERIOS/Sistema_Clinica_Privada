import { obtenerPacientesGuardados, type Paciente as FichaAnterior } from '../data/pacientes';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  useLista,
  nombre,
  areas,
  mensaje,
  type Persona,
  type Espacio,
  type Rol,
} from '../api';
import { Cabecera, EstadoLista, Dialogo, Etiqueta } from '../components/Trabajo';
import { useTrabajo } from '../contextoTrabajo';
type Claves = { correo: string; clave: string };
export default function Pacientes() {
  const { u, version, preguntar, refrescar } = useTrabajo(),
    admin = u.rol === 'Administrador';
  const lista = useLista<Persona>(admin ? '/personas' : '/personas/pacientes', version),
    esp = useLista<Espacio>('/gestion/espacios', version);
  const [busca, setB] = useState(''),
    [rol, setR] = useState(''),
    [editar, setEditar] = useState<Persona | null | undefined>(),
    [claves, setClaves] = useState<Claves>();
  const [anteriores] = useState(() => {
      try {
        return obtenerPacientesGuardados();
      } catch {
        return [];
      }
    }),
    [origen, setOrigen] = useState<FichaAnterior>();
  const porImportar = anteriores.filter((a) => !lista.datos.some((p) => p.ci === a.ci));
  const visibles = lista.datos.filter(
    (p) =>
      (!rol || p.rol === rol) &&
      (nombre(p) + ' ' + p.correo + ' ' + (p.ci || ''))
        .toLowerCase()
        .includes(busca.toLowerCase()),
  );
  return (
    <>
      <Cabecera
        titulo={admin ? 'Usuarios y permisos' : 'Pacientes'}
        detalle={
          admin
            ? 'Administra las cuentas, asigna personal y controla su acceso.'
            : 'Registra pacientes y consulta sus datos de contacto.'
        }
      >
        <button
          className="accion"
          onClick={() => {
            setOrigen(undefined);
            setEditar(null);
          }}
        >
          ＋ {admin ? 'Crear usuario' : 'Registrar paciente'}
        </button>
      </Cabecera>
      {porImportar.length > 0 && (
        <section className="bloque">
          <details>
            <summary>
              Fichas de la versión anterior en este navegador ({porImportar.length})
            </summary>
            <p>
              Revisa los datos y completa el correo para registrar cada paciente en la clínica.
            </p>
            {porImportar.map((a) => (
              <div className="subcab" key={a.id}>
                <span>
                  {a.nombre} {a.apellido} · {a.ci}
                </span>
                <button
                  onClick={() => {
                    setOrigen(a);
                    setEditar(null);
                  }}
                >
                  Usar ficha
                </button>
              </div>
            ))}
          </details>
        </section>
      )}
      <section className="bloque">
        <div className="filtros">
          <label>
            Buscar persona
            <input
              type="search"
              placeholder="Nombre, correo o CI"
              value={busca}
              onChange={(e) => setB(e.target.value)}
            />
          </label>
          {admin && (
            <label>
              Rol
              <select value={rol} onChange={(e) => setR(e.target.value)}>
                <option value="">Todos</option>
                {['Administrador', 'Recepción', 'Médico', 'Paciente'].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <EstadoLista {...lista} vacio={!visibles.length} />
        <div className="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Persona</th>
                <th>Rol</th>
                <th>Contacto</th>
                <th>Acceso</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{nombre(p)}</b>
                    <small>{p.ci ? 'CI ' + p.ci : p.especialidad}</small>
                  </td>
                  <td>{p.rol}</td>
                  <td>
                    {p.correo}
                    <small>{p.telefono}</small>
                  </td>
                  <td>
                    <Etiqueta valor={p.activo ? 'Habilitado' : 'Inactivo'} />
                  </td>
                  <td>
                    <div className="acciones">
                      <button
                        onClick={() => {
                          setOrigen(undefined);
                          setEditar(p);
                        }}
                      >
                        Editar
                      </button>
                      {p.rol === 'Paciente' && <Link to={'/pacientes/' + p.id}>Ver ficha</Link>}
                      {admin && p.id !== u.id && (
                        <button
                          onClick={() =>
                            preguntar({
                              titulo: p.activo ? 'Desactivar cuenta' : 'Reactivar cuenta',
                              texto: nombre(p),
                              enviar: () =>
                                api.patch('/personas/' + p.id, { activo: !p.activo }),
                            })
                          }
                        >
                          {p.activo ? 'Desactivar' : 'Reactivar'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {editar !== undefined && (
        <Editor
          origen={origen}
          persona={editar}
          admin={admin}
          espacios={esp.datos}
          cerrar={() => setEditar(undefined)}
          guardar={(c) => {
            setEditar(undefined);
            refrescar();
            if (c) setClaves(c);
          }}
        />
      )}
      {claves && (
        <Dialogo titulo="Acceso inicial del usuario" cerrar={() => setClaves(undefined)}>
          {(cerrar) => (
            <>
              <p>Entrega estas credenciales en privado. Se muestran una sola vez.</p>
              <dl className="credenciales">
                <dt>Correo</dt>
                <dd>{claves.correo}</dd>
                <dt>Contraseña inicial</dt>
                <dd>{claves.clave}</dd>
                <dt>Recuperación</dt>
                <dd>Se solicita por correo al olvidar la contraseña.</dd>
              </dl>
              <button className="accion" onClick={cerrar}>
                Ya las guardé
              </button>
            </>
          )}
        </Dialogo>
      )}
    </>
  );
}
function Editor({
  persona: p,
  origen,
  admin,
  espacios,
  cerrar,
  guardar,
}: {
  origen?: FichaAnterior;
  persona: Persona | null;
  admin: boolean;
  espacios: Espacio[];
  cerrar: () => void;
  guardar: (c?: Claves) => void;
}) {
  const [rol, setRol] = useState<Rol>(p?.rol || 'Paciente'),
    [error, setE] = useState(''),
    [ocupado, setO] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setO(true);
    setE('');
    try {
      const datos = {
        nombre: v.nombre,
        apellido: v.apellido,
        ...(v.telefono ? { telefono: v.telefono } : {}),
        ...(rol === 'Médico'
          ? { especialidad: v.especialidad, consultorioId: Number(v.consultorioId) }
          : {}),
      };
      if (p) {
        await api.patch('/personas/' + p.id, { ...datos, ...(rol !== p.rol ? { rol } : {}) });
        guardar();
      } else {
        const r = await api.post('/personas', {
          ...datos,
          correo: v.correo,
          rol,
          ...(v.ci ? { ci: v.ci } : {}),
        });
        guardar(r.data);
      }
    } catch (e) {
      setE(mensaje(e));
    } finally {
      setO(false);
    }
  }
  return (
    <Dialogo titulo={p ? 'Editar cuenta' : 'Nueva cuenta'} cerrar={cerrar}>
      {() => (
        <form className="campos" onSubmit={enviar}>
          <label>
            Nombre
            <input
              required
              name="nombre"
              defaultValue={p?.nombre ?? origen?.nombre}
              minLength={2}
              maxLength={70}
            />
          </label>
          <label>
            Apellido
            <input
              required
              name="apellido"
              defaultValue={p?.apellido ?? origen?.apellido}
              minLength={2}
              maxLength={70}
            />
          </label>
          <label className="ancho">
            Correo electrónico
            <input
              type="email"
              required
              name="correo"
              defaultValue={p?.correo}
              disabled={!!p}
            />
          </label>
          <label>
            Teléfono
            <input
              type="tel"
              name="telefono"
              pattern="\+?[0-9]{7,15}"
              defaultValue={p?.telefono ?? origen?.telefono}
            />
          </label>
          <label>
            Cédula de identidad
            <input
              name="ci"
              defaultValue={p?.ci ?? origen?.ci ?? ''}
              required={rol === 'Paciente' && !p}
              disabled={!!p}
              pattern="[0-9]{5,12}([ \-][0-9A-Za-z]{1,4})?"
            />
          </label>
          <label className="ancho">
            Rol
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value as Rol)}
              disabled={!admin || (!!p && !['Recepción', 'Administrador'].includes(p.rol))}
            >
              {(p && ['Recepción', 'Administrador'].includes(p.rol)
                ? ['Recepción', 'Administrador']
                : ['Paciente', 'Médico', 'Recepción', 'Administrador']
              ).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          {rol === 'Médico' && (
            <>
              <label>
                Especialidad
                <select name="especialidad" defaultValue={p?.especialidad || areas[0]}>
                  {areas.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label>
                Consultorio
                <select name="consultorioId" defaultValue={p?.consultorioId || ''} required>
                  <option value="">Seleccionar…</option>
                  {espacios
                    .filter(
                      (x) =>
                        x.tipo === 'Consultorio' && (x.habilitado || p?.consultorioId === x.id),
                    )
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
          {error && (
            <p className="error ancho" role="alert">
              {error}
            </p>
          )}
          <button className="accion ancho" disabled={ocupado}>
            {ocupado ? 'Guardando…' : 'Guardar cuenta'}
          </button>
        </form>
      )}
    </Dialogo>
  );
}
