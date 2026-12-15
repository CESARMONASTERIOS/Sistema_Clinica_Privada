// Lee las fichas que la versión original guardó en este navegador. Las nuevas se registran en PostgreSQL.
export interface Paciente {
  id: string;
  nombre: string;
  apellido: string;
  ci: string;
  telefono: string;
  estado: 'Activo' | 'Inactivo';
  especialidad: string;
}

const CLAVE_PACIENTES = 'clinica-pacientes';

function esPaciente(valor: unknown): valor is Paciente {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }

  const paciente = valor as Record<string, unknown>;
  return (
    typeof paciente.id === 'string' &&
    typeof paciente.nombre === 'string' &&
    typeof paciente.apellido === 'string' &&
    typeof paciente.ci === 'string' &&
    typeof paciente.telefono === 'string' &&
    (paciente.estado === 'Activo' || paciente.estado === 'Inactivo') &&
    typeof paciente.especialidad === 'string'
  );
}

export function obtenerPacientesGuardados(): Paciente[] {
  const datos = localStorage.getItem(CLAVE_PACIENTES);
  if (datos === null) {
    return [];
  }

  const pacientesGuardados: unknown = JSON.parse(datos);
  if (!Array.isArray(pacientesGuardados) || !pacientesGuardados.every(esPaciente)) {
    throw new Error('Los datos guardados de pacientes tienen un formato inválido.');
  }

  return pacientesGuardados;
}

