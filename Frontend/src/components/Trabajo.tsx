import { Contexto, type Pregunta, type Valores } from '../contextoTrabajo';
import { useState, useRef, useEffect, type ReactNode, type FormEvent } from 'react';
import { mensaje, type Persona } from '../api';
export function Trabajo({ u, children }: { u: Persona; children: ReactNode }) {
  const [version, setVersion] = useState(0),
    [pregunta, setPregunta] = useState<Pregunta | null>(null),
    [aviso, setAviso] = useState('');
  function refrescar() {
    setVersion((n) => n + 1);
  }
  return (
    <Contexto.Provider
      value={{
        u,
        version,
        refrescar,
        preguntar: (p) => {
          setAviso('');
          setPregunta(p);
        },
        notificar: setAviso,
      }}
    >
      {children}
      {aviso && (
        <div className="toast" role="status">
          {aviso}
          <button aria-label="Cerrar aviso" onClick={() => setAviso('')}>
            ×
          </button>
        </div>
      )}
      {pregunta && (
        <Dialogo titulo={pregunta.titulo} cerrar={() => setPregunta(null)}>
          {(fin) => (
            <Formulario
              pregunta={pregunta}
              terminar={() => {
                refrescar();
                setAviso('Cambios guardados.');
                fin();
              }}
            />
          )}
        </Dialogo>
      )}
    </Contexto.Provider>
  );
}
export function Dialogo({
  titulo,
  children,
  cerrar,
}: {
  titulo: string;
  cerrar: () => void;
  children: (fin: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} className="dialogo" onCancel={cerrar} aria-label={titulo}>
      <div className="dialogo-cab">
        <h2>{titulo}</h2>
        <button type="button" onClick={cerrar} aria-label="Cerrar ventana">
          ×
        </button>
      </div>
      {children(cerrar)}
    </dialog>
  );
}
function Formulario({ pregunta: p, terminar }: { pregunta: Pregunta; terminar: () => void }) {
  const [error, setError] = useState(''),
    [ocupado, setO] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setO(true);
    setError('');
    try {
      await p.enviar(Object.fromEntries(new FormData(e.currentTarget)) as Valores);
      terminar();
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setO(false);
    }
  }
  return (
    <form className="campos" onSubmit={enviar}>
      {p.texto && <p className="ancho">{p.texto}</p>}
      {p.campos?.map((c) => (
        <label className="ancho" key={c.k}>
          {c.t}
          {c.opciones ? (
            <select name={c.k} defaultValue={c.valor ?? ''} required={!c.opt}>
              <option value="">{c.opt ? 'Sin seleccionar' : 'Seleccionar…'}</option>
              {c.opciones.map((o) => {
                const x = typeof o === 'string' ? { v: o, t: o } : o;
                return (
                  <option key={x.v} value={x.v}>
                    {x.t}
                  </option>
                );
              })}
            </select>
          ) : c.tipo === 'textarea' ? (
            <textarea
              name={c.k}
              defaultValue={c.valor}
              required={!c.opt}
              minLength={Number(c.min) || undefined}
              maxLength={c.largo || 240}
            />
          ) : (
            <input
              name={c.k}
              type={c.tipo || 'text'}
              defaultValue={c.valor}
              required={!c.opt}
              min={c.min}
              max={c.max}
              minLength={
                ['text', 'search', undefined].includes(c.tipo)
                  ? Number(c.min) || undefined
                  : undefined
              }
              maxLength={c.largo}
              pattern={c.patron}
            />
          )}
        </label>
      ))}
      {error && (
        <p className="error ancho" role="alert">
          {error}
        </p>
      )}
      <button disabled={ocupado} className="accion ancho">
        {ocupado ? 'Guardando…' : p.boton || 'Guardar'}
      </button>
    </form>
  );
}
export function Cabecera({
  titulo,
  detalle,
  children,
}: {
  titulo: string;
  detalle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="cab-pagina">
      <div>
        <h1>{titulo}</h1>
        {detalle && <p>{detalle}</p>}
      </div>
      <div className="acciones">{children}</div>
    </div>
  );
}
export function EstadoLista({
  error,
  cargando,
  vacio,
  texto = 'Todavía no hay registros.',
}: {
  error?: string;
  cargando?: boolean;
  vacio?: boolean;
  texto?: string;
}) {
  if (error)
    return (
      <p role="alert" className="error">
        {error}
      </p>
    );
  if (cargando)
    return (
      <p role="status" className="vacio">
        Cargando…
      </p>
    );
  return vacio ? <p className="vacio">{texto}</p> : null;
}
export function Etiqueta({ valor }: { valor: string }) {
  const tono = [
    'Atendida',
    'Confirmada',
    'Aprobada',
    'Resuelta',
    'Aceptada',
    'Internado',
    'Habilitado',
  ].includes(valor)
    ? 'verde'
    : ['Pendiente', 'Solicitada', 'En espera', 'Ofrecida', 'Abierta', 'Alta indicada'].includes(
          valor,
        )
      ? 'ambar'
      : ['Cancelada', 'Rechazada', 'No asistió', 'Mantenimiento'].includes(valor)
        ? 'rojo'
        : 'azul';
  return <span className={'etiqueta ' + tono}>{valor}</span>;
}
