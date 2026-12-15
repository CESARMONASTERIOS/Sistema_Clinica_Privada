import { createContext, useContext } from 'react';
import type { Persona } from './api';

// Estado compartido con todas las paginas: usuario actual, actualizacion de
// sesion y indicador mientras se consulta /acceso/yo al cargar la aplicacion.
type Estado = {
  usuario: Persona | null;
  setUsuario: (p: Persona | null) => void;
  esperando: boolean;
};
export const Contexto = createContext<Estado>({
  usuario: null,
  setUsuario: () => {},
  esperando: true,
});
export const useSesion = () => useContext(Contexto);
