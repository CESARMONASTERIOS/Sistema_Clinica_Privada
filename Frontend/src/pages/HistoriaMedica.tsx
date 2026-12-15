import { useParams } from 'react-router-dom';
import Citas from './Citas';
// El servidor omite el resumen clínico en las vistas administrativas.
export default function HistoriaMedica() {
  const { id } = useParams();
  return <Citas historialId={Number(id)} />;
}
