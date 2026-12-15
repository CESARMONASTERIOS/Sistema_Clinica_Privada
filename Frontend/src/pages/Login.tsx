import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, destinos, fuerza, mensaje, type Persona } from '../api';
import { useSesion } from '../contextoSesion';
import Nav from '../components/Nav';
import Recuperar from './Recuperar';
type Modo = 'ingreso' | 'registro' | 'recuperar';
export default function Login({ modo = 'ingreso' }: { modo?: Modo }) {
  // La ruta /recuperar mantiene la dirección de la versión anterior.
  if (modo === 'recuperar') return <Recuperar />;
  return <Acceso modo={modo} />;
}

function Acceso({ modo }: { modo: 'ingreso' | 'registro' }) {
  const { setUsuario } = useSesion(),
    ir = useNavigate(),
    local = useLocation();
  const [imagen, setImagen] = useState({ id: '', imagen: '' }),
    [clave, setClave] = useState(''),
    [ver, setVer] = useState(false),
    [resultado, setResultado] = useState(''),
    [error, setError] = useState(''),
    [ocupado, setOcupado] = useState(false),
    [respuesta, setRespuesta] = useState('');
  const [revision, setRevision] = useState(0);
  function reto() {
    setRespuesta('');
    setImagen({ id: '', imagen: '' });
    setRevision((n) => n + 1);
  }
  useEffect(() => {
    if (modo !== 'ingreso') return;
    const peticion = new AbortController();
    api
      .get('/acceso/captcha', { signal: peticion.signal })
      .then((r) => {
        if (!peticion.signal.aborted) setImagen(r.data);
      })
      .catch((e) => {
        if (!peticion.signal.aborted) setError(mensaje(e));
      });
    return () => peticion.abort();
  }, [modo, revision]);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const v = Object.fromEntries(new FormData(e.currentTarget));
    setOcupado(true);
    try {
      if (modo === 'ingreso') {
        const { data: u } = await api.post<Persona>('/acceso/ingreso', {
          correo: v.correo,
          clave,
          reto: imagen.id,
          respuesta,
        });
        setUsuario(u);
        const volver = local.state?.volver as string | undefined;
        ir(volver?.startsWith('/') && !volver.startsWith('//') ? volver : destinos[u.rol], {
          replace: true,
        });
      } else {
        if (clave !== v.repetir) throw Error('Las contraseñas deben coincidir.');
        if (fuerza(clave) === 'Débil')
          throw Error('Usa al menos ocho caracteres y dos tipos de caracteres.');
        if (new TextEncoder().encode(clave).length > 72)
          throw Error('La contraseña supera los 72 bytes.');
        const { repetir: _, ...datos } = v;
        const r = await api.post('/acceso/' + modo, { ...datos, clave });
        setResultado(r.data.mensaje);
        setClave('');
      }
    } catch (e) {
      setError(mensaje(e));
      if (modo === 'ingreso') reto();
    } finally {
      setOcupado(false);
    }
  }
  const titulo = modo === 'registro' ? 'Crear cuenta de paciente' : 'Ingresar a la clínica';
  return (
    <>
      <Nav />
      <main className="acceso-grid">
        <aside className="acceso-foto">
          <div>
            <b>Clínica Privada</b>
            <h2>
              Tu atención,
              <br />
              en un solo lugar.
            </h2>
            <p>Consultas, seguimiento y atención hospitalaria.</p>
          </div>
        </aside>
        <section className="acceso-box">
          <Link to="/" className="volver">
            ← Volver al inicio
          </Link>
          <h1>{resultado ? 'Cuenta creada' : titulo}</h1>
          {resultado ? (
            <>
              <p>{resultado}</p>
              <Link className="accion" to="/login">
                Ir al ingreso
              </Link>
            </>
          ) : (
            <form onSubmit={enviar} className="campos">
              {modo === 'registro' && (
                <>
                  <label>
                    Nombre
                    <input
                      required
                      name="nombre"
                      maxLength={70}
                      minLength={2}
                      autoComplete="given-name"
                    />
                  </label>
                  <label>
                    Apellido
                    <input
                      required
                      name="apellido"
                      maxLength={70}
                      minLength={2}
                      autoComplete="family-name"
                    />
                  </label>
                  <label>
                    Cédula de identidad
                    <input
                      name="ci"
                      required
                      pattern="[0-9]{5,12}([ \-][0-9A-Za-z]{1,4})?"
                      placeholder="1234567"
                    />
                  </label>
                  <label>
                    Teléfono
                    <input
                      type="tel"
                      required
                      name="telefono"
                      pattern="\+?[0-9]{7,15}"
                      placeholder="70123456"
                    />
                  </label>
                </>
              )}
              <label className="ancho">
                Correo electrónico
                <input
                  type="email"
                  required
                  name="correo"
                  maxLength={200}
                  autoComplete="username"
                />
              </label>
              <label className="ancho">
                {modo === 'ingreso' ? 'Contraseña' : 'Nueva contraseña'}
                <input
                  type={ver ? 'text' : 'password'}
                  name="clave"
                  autoComplete={modo === 'ingreso' ? 'current-password' : 'new-password'}
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  required
                  minLength={modo === 'ingreso' ? 1 : 8}
                  maxLength={72}
                />
              </label>
              <button type="button" className="enlace ancho" onClick={() => setVer(!ver)}>
                {ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              </button>
              {modo !== 'ingreso' && (
                <>
                  <div className="ancho fortaleza" aria-live="polite">
                    Fortaleza <b>{clave ? fuerza(clave) : '—'}</b>
                    <meter
                      min={0}
                      max={3}
                      value={
                        !clave
                          ? 0
                          : fuerza(clave) === 'Débil'
                            ? 1
                            : fuerza(clave) === 'Intermedia'
                              ? 2
                              : 3
                      }
                    />
                    <small>
                      Combina letras, números o símbolos. Con 12 caracteres y tres grupos se
                      considera fuerte.
                    </small>
                  </div>
                  <label className="ancho">
                    Repetir contraseña
                    <input
                      type="password"
                      name="repetir"
                      required
                      autoComplete="new-password"
                    />
                  </label>
                </>
              )}
              {modo === 'ingreso' && (
                <div className="ancho captcha">
                  <div>
                    {imagen.imagen && <img alt="Código visual CAPTCHA" src={imagen.imagen} />}
                    <button type="button" className="enlace" onClick={reto}>
                      Otra imagen
                    </button>
                  </div>
                  <label>
                    Escribe el código de la imagen
                    <input
                      value={respuesta}
                      onChange={(e) => setRespuesta(e.target.value)}
                      required
                      autoComplete="off"
                      maxLength={12}
                    />
                  </label>
                </div>
              )}
              {error && (
                <div className="error ancho" role="alert">
                  {error}
                </div>
              )}
              <button
                className="accion ancho"
                disabled={ocupado || (modo === 'ingreso' && !imagen.id)}
              >
                {ocupado ? 'Procesando…' : titulo}
              </button>
            </form>
          )}
          {!resultado && (
            <div className="acceso-links">
              {modo !== 'ingreso' && <Link to="/login">Volver al ingreso</Link>}
              {modo !== 'registro' && <Link to="/registro">Crear cuenta de paciente</Link>}
              <Link to="/recuperar">Olvidé mi contraseña</Link>
            </div>
          )}
        </section>
      </main>
    </>
  );
}