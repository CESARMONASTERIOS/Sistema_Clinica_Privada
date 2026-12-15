import axios from 'axios';
import { useState, useEffect } from 'react';
// Usamos una cookie HttpOnly. Axios envía la sesión sin exponerla a JavaScript.
export const api = axios.create({ baseURL: '/api', withCredentials: true, timeout: 15000 });
export function mensaje(e: unknown) {
  if (axios.isAxiosError(e)) {
    const m = e.response?.data?.message;
    return Array.isArray(m)
      ? m.join(' · ')
      : m || 'No se pudo conectar con la clínica. Verifica que el backend esté encendido.';
  }
  return e instanceof Error ? e.message : 'No se pudo completar la operación.';
}
export type Rol = 'Administrador' | 'Recepción' | 'Médico' | 'Paciente';
export type Persona = {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  rol: Rol;
  especialidad?: string;
  consultorioId?: number;
  ci?: string;
  activo?: boolean;
  sistemas?: boolean;
};
export type Medico = { id: number; nombre: string; especialidad: string; consultorio: string };
export type Cita = {
  id: number;
  medicoId: number;
  pacienteId: number;
  fecha: string;
  hora: string;
  fin: string;
  estado: string;
  medico: string;
  paciente: string;
  especialidad: string;
  consultorio: string;
  motivo?: string;
  resumen?: string;
  control?: string;
};
export type Espera = {
  id: number;
  pacienteId: number;
  paciente: string;
  especialidad: string;
  estado: string;
  fecha?: string;
  hora?: string;
  medico?: string;
};
export type Espacio = { id: number; nombre: string; tipo: string; habilitado: boolean };
export const areas = ['Medicina General', 'Cardiología', 'Pediatría', 'Traumatología'];
export const dias = [
  '',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];
export const destinos: Record<Rol, string> = {
  Administrador: '/admin',
  Recepción: '/recepcion',
  Médico: '/medico',
  Paciente: '/portal',
};
export const hoy = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz' }).format(new Date());
export const fechaTexto = (v: string) =>
  v
    ? new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(v.slice(0, 10) + 'T12:00:00Z'),
      )
    : '—';
export const nombre = (p: Persona) => p.nombre + ' ' + p.apellido;
export function useLista<T>(ruta: string, version: number) {
  // Asociamos la respuesta a sus filtros: al cambiar de ruta nunca aparecen los datos anteriores.
  const [respuesta, setRespuesta] = useState<{
    ruta: string;
    version: number;
    datos: T[];
    error: string;
  }>();
  useEffect(() => {
    if (!ruta) return;
    const peticion = new AbortController();
    api
      .get<T[]>(ruta, { signal: peticion.signal })
      .then((r) => {
        if (!peticion.signal.aborted) setRespuesta({ ruta, version, datos: r.data, error: '' });
      })
      .catch((e) => {
        if (!peticion.signal.aborted)
          setRespuesta({ ruta, version, datos: [], error: mensaje(e) });
      });
    return () => peticion.abort();
  }, [ruta, version]);
  if (!ruta || respuesta?.ruta !== ruta || respuesta.version !== version)
    return { datos: [] as T[], error: '', cargando: !!ruta };
  return { datos: respuesta.datos, error: respuesta.error, cargando: false };
}
export function fuerza(s: string) {
  const grupos = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9\s]/].filter((rx) => rx.test(s)).length;
  return s.length < 8 || grupos < 2
    ? 'Débil'
    : s.length >= 12 && grupos >= 3
      ? 'Fuerte'
      : 'Intermedia';
}