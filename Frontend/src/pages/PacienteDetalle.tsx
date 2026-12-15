import { Link, useParams } from 'react-router-dom';
import { useLista, nombre, type Persona } from '../api';
import { Cabecera, EstadoLista } from '../components/Trabajo';
import { useTrabajo } from '../contextoTrabajo';
// Esta ficha contiene únicamente información administrativa del paciente.
export default function PacienteDetalle() {
  const { id } = useParams(),
    { version } = useTrabajo(),
    q = useLista<Persona>('/personas/pacientes', version),
    p = q.datos.find((x) => x.id === Number(id));
  return (
    <>
      <Cabecera titulo={p ? nombre(p) : 'Ficha del paciente'}>
        <Link to="/pacientes">Volver a pacientes</Link>
      </Cabecera>
      <EstadoLista {...q} vacio={!p} texto="Paciente no disponible." />
      {p && (
        <section className="bloque">
          <h2>Datos del paciente</h2>
          <dl className="credenciales">
            <dt>Documento</dt>
            <dd>{p.ci}</dd>
            <dt>Correo</dt>
            <dd>{p.correo}</dd>
            <dt>Teléfono</dt>
            <dd>{p.telefono || 'Sin registrar'}</dd>
          </dl>
          <Link className="accion" to={'/pacientes/' + id + '/historial'}>
            Ver historial de citas
          </Link>
        </section>
      )}
    </>
  );
}
