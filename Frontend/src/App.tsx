import { BrowserRouter, Route, Routes, Outlet, Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Sesion } from './Sesion';
import { useSesion } from './contextoSesion';
import { destinos, type Rol } from './api';
import { Marco } from './components/Panel';
import { gestor, clinicos, personal, conEspera } from './menu';
import { Trabajo } from './components/Trabajo';
import Inicio from './pages/Inicio';
import Login from './pages/Login';
import Registro from './pages/Registro';
import Citas from './pages/Citas';
import Pacientes from './pages/Pacientes';
import PacienteDetalle from './pages/PacienteDetalle';
import HistoriaMedica from './pages/HistoriaMedica';
import Habitaciones from './pages/Habitaciones';
import PortalPaciente from './pages/PortalPaciente';
import PanelAdministrador from './pages/PanelAdministrador';
import PanelMedico from './pages/PanelMedico';
import PanelRecepcion from './pages/PanelRecepcion';
import Espera from './pages/Espera';
import { Horarios, Incidencias, Avisos } from './pages/Gestion';
import { Reportes, Bitacora } from './pages/Reportes';
import './App.css';
import './clinica.css';
// El menú guía al usuario; el guard del backend comprueba los permisos en cada petición.
function Privado() {
  const { usuario, esperando } = useSesion(),
    l = useLocation();
  if (esperando) return <p className="vacio">Abriendo clínica…</p>;
  if (!usuario)
    return <Navigate to="/login" replace state={{ volver: l.pathname + l.search + l.hash }} />;
  return (
    <Trabajo key={usuario.id} u={usuario}>
      <Marco u={usuario}>
        <Outlet />
      </Marco>
    </Trabajo>
  );
}
function Permiso({ roles, children }: { roles: Rol[]; children: ReactNode }) {
  const { usuario } = useSesion(),
    l = useLocation();
  if (!roles.includes(usuario!.rol)) return <Navigate replace to={destinos[usuario!.rol]} />;
  if (l.pathname === '/portal' && l.hash === '#solicitud')
    return <Navigate replace to="/citas?nueva=1" />;
  return children;
}
export default function App() {
  return (
    <BrowserRouter>
      <Sesion>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/login" element={<Login key="ingreso" />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/recuperar" element={<Login key="recuperar" modo="recuperar" />} />
          <Route element={<Privado />}>
            <Route
              path="/admin"
              element={
                <Permiso roles={['Administrador']}>
                  <PanelAdministrador />
                </Permiso>
              }
            />
            <Route
              path="/portal"
              element={
                <Permiso roles={['Paciente']}>
                  <PortalPaciente />
                </Permiso>
              }
            />
            <Route
              path="/medico"
              element={
                <Permiso roles={['Médico']}>
                  <PanelMedico />
                </Permiso>
              }
            />
            <Route
              path="/recepcion"
              element={
                <Permiso roles={['Recepción']}>
                  <PanelRecepcion />
                </Permiso>
              }
            />
            <Route path="/citas" element={<Citas />} />
            <Route
              path="/pacientes"
              element={
                <Permiso roles={gestor}>
                  <Pacientes />
                </Permiso>
              }
            />
            <Route
              path="/pacientes/:id"
              element={
                <Permiso roles={gestor}>
                  <PacienteDetalle />
                </Permiso>
              }
            />
            <Route
              path="/pacientes/:id/historial"
              element={
                <Permiso roles={gestor}>
                  <HistoriaMedica />
                </Permiso>
              }
            />
            <Route path="/habitaciones" element={<Habitaciones />} />
            <Route
              path="/espera"
              element={
                <Permiso roles={conEspera}>
                  <Espera />
                </Permiso>
              }
            />
            <Route
              path="/horarios"
              element={
                <Permiso roles={clinicos}>
                  <Horarios />
                </Permiso>
              }
            />
            <Route
              path="/incidencias"
              element={
                <Permiso roles={personal}>
                  <Incidencias />
                </Permiso>
              }
            />
            <Route
              path="/avisos"
              element={
                <Permiso roles={conEspera}>
                  <Avisos />
                </Permiso>
              }
            />
            <Route
              path="/reportes"
              element={
                <Permiso roles={clinicos}>
                  <Reportes />
                </Permiso>
              }
            />
            <Route
              path="/bitacora"
              element={
                <Permiso roles={['Administrador']}>
                  <Bitacora />
                </Permiso>
              }
            />
          </Route>
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </Sesion>
    </BrowserRouter>
  );
}
