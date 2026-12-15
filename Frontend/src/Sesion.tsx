import { Contexto } from './contextoSesion';
import { useState, useEffect, type ReactNode } from 'react';
import { api, type Persona } from './api';

// Al iniciar el navegador consulta la cookie activa. Mientras espera muestra
// una pantalla de carga; si no hay sesion, las rutas privadas redirigen al login.
export function Sesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Persona | null>(null),
    [esperando, setEspera] = useState(true);
  useEffect(() => {
    let actual = true;
    api
      .get('/acceso/yo')
      .then((r) => {
        if (actual) setUsuario(r.data);
      })
      .catch(() => {})
      .finally(() => {
        if (actual) setEspera(false);
      });
    const i = api.interceptors.response.use(
      (r) => r,
      (e) => {
        if (e.response?.status === 401 && !e.config?.url?.startsWith('/acceso/ingreso'))
          setUsuario(null);
        return Promise.reject(e);
      },
    );
    return () => {
      actual = false;
      api.interceptors.response.eject(i);
    };
  }, []);
  return (
    <Contexto.Provider value={{ usuario, setUsuario, esperando }}>{children}</Contexto.Provider>
  );
}
