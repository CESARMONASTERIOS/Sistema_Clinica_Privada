import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, fuerza, mensaje } from '../api';
import Nav from '../components/Nav';

// El mismo formulario atiende los cuatro roles. El servidor decide si requiere autorización.
export default function Recuperar() {
  const [correo, setCorreo] = useState('');
  const [paso, setPaso] = useState(1);
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function solicitar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.post('/acceso/recuperar/solicitar', { correo });
      setAviso(data.mensaje);
      setPaso(2);
    } catch (err) {
      setError(mensaje(err));
    } finally {
      setEnviando(false);
    }
  }

  async function cambiar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setError('');
    if (new TextEncoder().encode(clave).length > 72)
      return setError('La contraseña supera los 72 bytes.');
    if (clave !== datos.get('repetir')) return setError('Las contraseñas deben coincidir.');
    if (fuerza(clave) === 'Débil')
      return setError('Usa ocho caracteres o más y combina al menos dos grupos.');
    setEnviando(true);
    try {
      // El código y la contraseña viajan únicamente en el cuerpo de esta petición.
      const { data } = await api.post('/acceso/recuperar', {
        correo,
        codigo: datos.get('codigo'),
        clave,
      });
      setAviso(data.mensaje);
      setPaso(3);
      setClave('');
    } catch (err) {
      setError(mensaje(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Nav />
      <main className="acceso-grid">
        <aside className="acceso-foto">
          <div>
            <b>Clínica Privada</b>
            <h2>Recupera tu acceso</h2>
            <p>El código es privado. El personal de la clínica nunca te lo pedirá.</p>
          </div>
        </aside>
        <section className="acceso-box">
          <Link className="volver" to="/login">
            ← Volver al ingreso
          </Link>
          <h1>
            {
              ['', 'Recuperar contraseña', 'Ingresa tu código', 'Contraseña actualizada'][
                paso
              ]
            }
          </h1>
          {paso === 1 && (
            <>
              <p>
                Usa el correo registrado en tu cuenta. Si trabajas en la clínica, Sistemas
                debe autorizar el envío.
              </p>
              <form className="campos" onSubmit={solicitar}>
                <label className="ancho">
                  Correo electrónico
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    autoComplete="email"
                  />
                </label>
                <button className="accion ancho" disabled={enviando}>
                  {enviando ? 'Solicitando…' : 'Solicitar código'}
                </button>
                <button
                  disabled={enviando}
                  type="button"
                  className="enlace ancho"
                  onClick={(e) => {
                    if (e.currentTarget.form?.reportValidity()) {
                      setPaso(2);
                      setError('');
                      setAviso('');
                    }
                  }}
                >
                  Ya tengo un código
                </button>
              </form>
            </>
          )}
          {paso === 2 && (
            <>
              {aviso && <p role="status">{aviso}</p>}
              <p>
                Revisa <strong style={{ overflowWrap: 'anywhere' }}>{correo}</strong>. El
                código dura 10 minutos. Tienes tres intentos.
              </p>
              <form className="campos" onSubmit={cambiar}>
                <label className="ancho">
                  Código de 6 dígitos
                  <input
                    name="codigo"
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="000000"
                  />
                </label>
                <label className="ancho">
                  Nueva contraseña
                  <input
                    type="password"
                    minLength={8}
                    maxLength={72}
                    required
                    value={clave}
                    onChange={(e) => setClave(e.target.value)}
                    autoComplete="new-password"
                  />
                </label>
                <div className="ancho fortaleza">
                  Fortaleza <b>{clave ? fuerza(clave) : '—'}</b>
                </div>
                <label className="ancho">
                  Repetir contraseña
                  <input
                    type="password"
                    name="repetir"
                    minLength={8}
                    maxLength={72}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <button className="accion ancho" disabled={enviando}>
                  Guardar contraseña
                </button>
                <button
                  type="button"
                  className="enlace ancho"
                  disabled={enviando}
                  onClick={() => {
                    setPaso(1);
                    setError('');
                    setClave('');
                    setAviso('');
                  }}
                >
                  Cambiar correo o solicitar otro código
                </button>
                <small className="ancho">
                  Espera al menos un minuto antes de volver a solicitarlo.
                </small>
              </form>
            </>
          )}
          {paso === 3 && (
            <>
              <p role="status">{aviso}</p>
              <Link className="accion" to="/login">
                Ir al ingreso
              </Link>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    </>
  );
}