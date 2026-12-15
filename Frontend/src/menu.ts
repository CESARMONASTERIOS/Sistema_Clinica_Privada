import type { Rol } from './api';
// Cada entrada describe la ruta y los roles que pueden verla.
export const gestor: Rol[] = ['Administrador', 'Recepción'],
  clinicos: Rol[] = ['Administrador', 'Médico'],
  personal: Rol[] = ['Administrador', 'Médico', 'Recepción'],
  conEspera: Rol[] = ['Administrador', 'Recepción', 'Paciente'],
  todos: Rol[] = [...personal, 'Paciente'];
export const menus = [
  { ruta: '/citas', titulo: 'Agenda de citas', roles: todos, icono: 'agenda' },
  { ruta: '/pacientes', titulo: 'Usuarios y permisos', roles: gestor, icono: 'usuarios' },
  { ruta: '/espera', titulo: 'Lista de espera', roles: conEspera, icono: 'reloj' },
  { ruta: '/horarios', titulo: 'Horarios y ausencias', roles: clinicos, icono: 'calendario' },
  { ruta: '/habitaciones', titulo: 'Habitaciones', roles: todos, icono: 'cama' },
  { ruta: '/avisos', titulo: 'Avisos', roles: conEspera, icono: 'avisos' },
  { ruta: '/incidencias', titulo: 'Incidencias', roles: personal, icono: 'incidencia' },
  { ruta: '/reportes', titulo: 'Reportes', roles: clinicos, icono: 'grafico' },
  {
    ruta: '/bitacora',
    titulo: 'Bitácora de acceso',
    roles: ['Administrador'],
    icono: 'bitacora',
  },
];
