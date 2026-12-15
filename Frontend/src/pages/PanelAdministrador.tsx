import { useState } from 'react';
import { Resumen } from '../components/Panel';
import { useTrabajo } from '../contextoTrabajo';
import Sistemas from './Sistemas';

// El botón solo aparece en el panel de administradores autorizados.
export default function PanelAdministrador() {
  const { u } = useTrabajo();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      {u.rol === 'Administrador' && u.sistemas && (
        <div className="acciones" style={{ marginBottom: 18 }}>
          <button className="accion" type="button" onClick={() => setAbierto(!abierto)}>
            {abierto ? 'Volver al resumen' : 'Sistemas · Recuperaciones'}
          </button>
        </div>
      )}
      {u.sistemas && abierto ? <Sistemas /> : <Resumen />}
    </>
  );
}