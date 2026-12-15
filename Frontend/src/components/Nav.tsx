import { Link } from 'react-router-dom';
import { useSesion } from '../contextoSesion';
import { destinos } from '../api';
// El menú público enlaza al panel que corresponde a la sesión actual.
export default function Nav() {
  const { usuario } = useSesion();
  return (
    <header className="navbar">
      <div className="navbar-contenido">
        <Link className="logo" to="/">
          <div className="logo-icono">+</div>
          <div className="logo-texto">
            Clínica <span>Privada</span>
          </div>
        </Link>
        <nav className="menu" aria-label="Menú principal">
          <Link to="/">Inicio</Link>
          <Link to={usuario ? destinos[usuario.rol] : '/login'}>
            {usuario ? 'Mi panel' : 'Ingresar'}
          </Link>
          {!usuario && <Link to="/registro">Crear cuenta</Link>}
        </nav>
      </div>
    </header>
  );
}
