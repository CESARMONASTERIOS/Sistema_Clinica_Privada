import { menus, gestor } from '../menu';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSesion } from '../contextoSesion';
import {
  api,
  destinos,
  fechaTexto,
  hoy,
  mensaje,
  useLista,
  type Persona,
  type Rol,
  type Cita,
  type Espera,
} from '../api';
import { EstadoLista, Etiqueta } from './Trabajo';
import { useTrabajo } from '../contextoTrabajo';
import type { Solicitud, Incidente, Aviso } from '../pages/Gestion';
import type { Internacion } from '../pages/Habitaciones';
const trazos: Record<string, string> = {
  inicio: 'M3 10 12 3l9 7v10h-6v-6H9v6H3z',
  agenda: 'M5 5h14v15H5z M8 3v4m8-4v4M5 10h14m-11 4h4',
  usuarios:
    'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3 4c3 0 4 2 4 5',
  reloj: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-9-6v6l4 2',
  calendario: 'M3 6h18v15H3z M7 3v6m10-6v6M3 11h18m-14 4h4',
  cama: 'M3 5v15m0-4h18v4m0-4v-5H9v5M5 10h2v2H5z',
  avisos: 'M3 5h18v14H3z m0 1 9 7 9-7',
  incidencia: 'm12 3 10 17H2z m0 5v6m0 2v1',
  grafico: 'M4 3v17h17M8 16v-4m5 4V7m5 9v-6',
  bitacora: 'M6 3h12v18H6z M9 8h6m-6 4h6m-6 4h4',
  salir: 'M10 4H4v16h6m-1-8h12m-4-4 4 4-4 4',
  cruz: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
  menu: 'M3 6h18M3 12h18M3 18h18',
};
export function Icono({ id }: { id: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={trazos[id]} />
    </svg>
  );
}
function nombreMenu(t: string, u: Rol) {
  if (t === 'Usuarios y permisos' && u === 'Recepción') return 'Pacientes';
  if (t === 'Agenda de citas' && u === 'Paciente') return 'Mis citas';
  if (t === 'Agenda de citas' && u === 'Médico') return 'Mi agenda';
  if (t === 'Habitaciones' && !gestor.includes(u)) return 'Internaciones';
  return t;
}
export function Marco({ u, children }: { u: Persona; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false),
    [error, setError] = useState(''),
    { setUsuario } = useSesion(),
    ir = useNavigate(),
    { refrescar } = useTrabajo();
  async function salir() {
    try {
      await api.post('/acceso/salida');
      setUsuario(null);
      ir('/login', { replace: true });
    } catch (e) {
      setError(mensaje(e));
    }
  }
  return (
    <div className="aplicacion">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      {abierto && (
        <button className="velo" aria-label="Cerrar menú" onClick={() => setAbierto(false)} />
      )}
      <aside id="menu-panel" className={'lateral ' + (abierto ? 'visible' : '')}>
        <Link className="marca-panel" to="/">
          <i>+</i>
          <span>
            Clínica <b>Privada</b>
          </span>
        </Link>
        <div className="lateral-rol">{u.rol}</div>
        <nav aria-label="Menú del panel" onClick={() => setAbierto(false)}>
          <NavLink end to={destinos[u.rol]}>
            <Icono id="inicio" />
            Resumen
          </NavLink>
          {menus
            .filter((m) => m.roles.includes(u.rol))
            .map((m) => (
              <NavLink key={m.ruta} to={m.ruta}>
                <Icono id={m.icono} />
                {nombreMenu(m.titulo, u.rol)}
              </NavLink>
            ))}
        </nav>
        <div className="pie-lateral">
          <span className="avatar">
            {u.nombre[0]}
            {u.apellido[0]}
          </span>
          <div>
            <b>{u.nombre}</b>
            <small>{u.rol}</small>
          </div>
          <button onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión">
            <Icono id="salir" />
          </button>
        </div>
      </aside>
      <div className="principal">
        <header className="barra-panel">
          <button
            className="movil-menu"
            aria-controls="menu-panel"
            aria-expanded={abierto}
            onClick={() => setAbierto(!abierto)}
          >
            <Icono id="menu" /> Menú
          </button>
          <span>
            Clínica Privada <b>/</b> {u.rol}
          </span>
          <button className="actualizar" onClick={refrescar}>
            ↻ Actualizar
          </button>
        </header>
        <main id="contenido" className="contenido-panel">
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
export function Resumen() {
  const { u, version, preguntar } = useTrabajo(),
    { setUsuario } = useSesion(),
    rol = u.rol,
    admin = rol === 'Administrador',
    rec = rol === 'Recepción',
    doc = rol === 'Médico',
    pac = rol === 'Paciente';
  const citas = useLista<Cita>('/agenda/citas', version),
    sol = useLista<Solicitud>(admin || doc ? '/gestion/solicitudes' : '', version),
    esp = useLista<Espera>(doc ? '' : '/agenda/espera', version),
    inc = useLista<Incidente>(pac ? '' : '/gestion/incidencias', version),
    av = useLista<Aviso>(doc ? '' : '/gestion/avisos', version),
    intern = useLista<Internacion>('/gestion/internaciones', version);
  const dia = hoy(),
    delDia = citas.datos.filter((c) => c.fecha === dia),
    abiertas = citas.datos.filter((c) =>
      ['Pendiente', 'Confirmada', 'En sala', 'En consulta'].includes(c.estado),
    ),
    prox = abiertas
      .filter((c) => c.fecha >= dia)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)),
    pendientes = sol.datos.filter((x) => x.estado === 'Pendiente').length;
  const titulo = admin
    ? 'Panel de administración'
    : rec
      ? 'Panel de recepción'
      : doc
        ? 'Panel médico'
        : 'Portal del paciente';
  const indicadores = [
    {
      t: pac ? 'Próximas citas' : 'Citas de hoy',
      n: pac ? prox.length : delDia.length,
      r: '/citas',
      i: 'agenda',
    },
    admin || doc
      ? { t: 'Solicitudes pendientes', n: pendientes, r: '/horarios', i: 'calendario' }
      : {
          t: 'En lista de espera',
          n: esp.datos.filter((x) => ['En espera', 'Ofrecida'].includes(x.estado)).length,
          r: '/espera',
          i: 'reloj',
        },
    {
      t: 'Internaciones activas',
      n: intern.datos.filter((x) => x.estado !== 'Cerrada').length,
      r: '/habitaciones',
      i: 'cama',
    },
    admin || doc
      ? {
          t: 'Incidencias abiertas',
          n: inc.datos.filter((x) => x.estado === 'Abierta').length,
          r: '/incidencias',
          i: 'incidencia',
        }
      : {
          t: 'Avisos pendientes',
          n: av.datos.filter((x) => !x.resuelto).length,
          r: '/avisos',
          i: 'avisos',
        },
  ];
  const tareas = admin
    ? [
        ['Usuarios y permisos', 'Crear cuentas y asignar personal', '/pacientes', 'usuarios'],
        ['Horarios y suplencias', 'Revisar solicitudes de médicos', '/horarios', 'calendario'],
        ['Reportes de citas', 'Consultar estadísticas y exportar PDF', '/reportes', 'grafico'],
      ]
    : rec
      ? [
          ['Registrar paciente', 'Crear una ficha de contacto', '/pacientes', 'usuarios'],
          ['Lista de espera', 'Ofrecer el siguiente turno disponible', '/espera', 'reloj'],
          ['Habitaciones', 'Asignar camas y registrar salidas', '/habitaciones', 'cama'],
        ]
      : doc
        ? [
            ['Mi agenda', 'Atender y cerrar consultas', '/citas', 'agenda'],
            ['Mi horario', 'Solicitar cambios o una ausencia', '/horarios', 'calendario'],
            ['Internaciones', 'Revisar pacientes e indicar altas', '/habitaciones', 'cama'],
          ]
        : [
            ['Mis citas', 'Reprogramar y consultar constancias', '/citas', 'agenda'],
            ['Lista de espera', 'Anotarse y responder ofertas', '/espera', 'reloj'],
            ['Mis avisos', 'Consultar los cambios de la clínica', '/avisos', 'avisos'],
          ];
  return (
    <>
      <div className="portada-panel">
        <div className="portada-texto">
          <time>
            {new Intl.DateTimeFormat('es-BO', {
              dateStyle: 'full',
              timeZone: 'America/La_Paz',
            }).format(new Date())}
          </time>
          <h1>{titulo}</h1>
          <p>
            {pac
              ? 'Hola, ' + u.nombre + '. Aquí puedes organizar tus consultas.'
              : doc
                ? 'Dr(a). ' + u.nombre + ' ' + u.apellido + ' · ' + u.especialidad
                : rec
                  ? 'Coordina las llegadas, los turnos y las habitaciones.'
                  : 'Supervisa la agenda, el personal y la operación de la clínica.'}
          </p>
          <Link to={pac || rec ? '/citas?nueva=1' : doc ? '/citas' : '/reportes'}>
            {pac || rec ? 'Reservar una cita' : doc ? 'Abrir mi agenda' : 'Ver reportes'}{' '}
            <span>→</span>
          </Link>
        </div>
        <div
          className="portada-img"
          style={{
            backgroundImage:
              'url(/imagen' + (doc ? '2' : pac ? '1' : rec ? '6' : '1') + '.jpg)',
          }}
        />
      </div>
      <EstadoLista
        error={citas.error || sol.error || esp.error || inc.error || av.error || intern.error}
      />
      <div className="indicadores">
        {indicadores.map((k) => (
          <Link key={k.t} to={k.r}>
            <span>
              <Icono id={k.i} />
            </span>
            <strong>{k.n}</strong>
            <small>{k.t}</small>
          </Link>
        ))}
      </div>
      <div className="resumen-grid">
        <section className="bloque">
          <div className="subcab">
            <h2>Próximas citas</h2>
            <Link to="/citas">Ver agenda →</Link>
          </div>
          <EstadoLista
            {...citas}
            vacio={!prox.length}
            texto="Aún no hay próximas citas. Las reservas aparecerán aquí."
          />
          {prox.slice(0, 5).map((c) => (
            <div className="proxima" key={c.id}>
              <div>
                <strong>{c.hora}</strong>
                <small>{fechaTexto(c.fecha)}</small>
              </div>
              <div>
                <b>{pac ? c.medico : c.paciente}</b>
                <small>{c.especialidad}</small>
              </div>
              <Etiqueta valor={c.estado} />
            </div>
          ))}
        </section>
        <section className="bloque">
          <h2>Acciones frecuentes</h2>
          {tareas.map(([t, d, r, i]) => (
            <Link className="tarea" key={t} to={r}>
              <span>
                <Icono id={i} />
              </span>
              <div>
                <b>{t}</b>
                <small>{d}</small>
              </div>
              <i>›</i>
            </Link>
          ))}
        </section>
      </div>
      {pac && (
        <section className="bloque">
          <div className="subcab">
            <h2>Mi contacto</h2>
            <button
              onClick={() =>
                preguntar({
                  titulo: 'Actualizar mi teléfono',
                  campos: [
                    {
                      k: 'telefono',
                      t: 'Teléfono',
                      tipo: 'tel',
                      patron: '\\+?[0-9]{7,15}',
                      valor: u.telefono,
                    },
                  ],
                  enviar: async (v) => {
                    await api.patch('/acceso/contacto', v);
                    setUsuario({ ...u, telefono: v.telefono });
                  },
                })
              }
            >
              Editar teléfono
            </button>
          </div>
          <p>
            {u.correo} · {u.telefono || 'Sin teléfono registrado'}
          </p>
        </section>
      )}
    </>
  );
}
