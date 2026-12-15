'use strict';

// Para la copia local de la clínica con PostgreSQL. Guardar al lado de Backend/package.json.
// Uso: node .\acceso-demo.cjs admin
// El programa renueva el código privado. La contraseña se elige después, en la web.
const { createHash, randomBytes } = require('node:crypto');
const path = require('node:path');
const { Client } = require('pg');
const entorno = require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

// Solo se admiten las fichas que crea el instalador de demostración.
const ejemplos = new Map([
  ['admin', ['Administrador', 'Administración', 'Clínica']],
  ['recepcion', ['Recepción', 'Lucía', 'Flores']],
  ['medico', ['Médico', 'Daniela', 'Ríos']],
  ['paciente', ['Paciente', 'Valeria', 'Rojas']],
]);
const instalar = 'Ejecuta npm run preparar -- --demo en Backend y guarda las claves de las cuentas nuevas.';

async function renovar() {
  const alias = process.argv[2];
  if (process.argv.length !== 3 || !ejemplos.has(alias)) {
    throw Error('Uso: node .\\acceso-demo.cjs admin\nOpciones: admin, recepcion, medico o paciente.');
  }
  if (entorno.error) throw Error('Falta el archivo Backend/.env o no se pudo abrir.');
  const host = (process.env.DB_HOST || '127.0.0.1').toLowerCase();
  if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw Error('Usa esta utilidad únicamente en tu instalación local de demostración.');
  }
  if (!process.env.DB_PASSWORD) throw Error('Falta DB_PASSWORD en Backend/.env.');
  const db = new Client({
    host,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'clinica_privada',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 8000,
    statement_timeout: 8000,
  });
  const correo = alias + '@clinica.test';
  const [rol, nombre, apellido] = ejemplos.get(alias);
  await db.connect();
  try {
    // La renovación y su registro en la bitácora se realizan juntos.
    await db.query('BEGIN');
    const { rows: [u] } = await db.query(
      'SELECT id, rol, nombre, apellido, activo FROM usuarios WHERE correo=$1 FOR UPDATE',
      [correo],
    );
    if (!u) throw Error('No se encontró la cuenta de prueba. ' + instalar);
    if (!u.activo || u.rol !== rol || u.nombre !== nombre || u.apellido !== apellido) {
      throw Error('La cuenta está inactiva o no coincide con la ficha original de prueba. Sin cambios.');
    }
    // El formulario de recuperación espera 32 caracteres hexadecimales.
    // Solo se almacena la huella del código. El anterior queda invalidado.
    const codigo = randomBytes(16).toString('hex');
    const huella = createHash('sha256').update(codigo).digest('hex');
    await db.query('UPDATE usuarios SET recuperacion_hash=$1 WHERE id=$2', [huella, u.id]);
    await db.query(
      `INSERT INTO bitacora(usuario_id, evento, detalle, ip, navegador, momento)
       VALUES ($1, 'recuperación', 'Código de prueba renovado desde consola local',
               host(inet_client_addr()), 'Consola local', CURRENT_TIMESTAMP)`,
      [u.id],
    );
    await db.query('COMMIT');
    console.log('Abre http://localhost:5173/recuperar');
    console.log('Correo: ' + correo);
    console.log('Código de recuperación: ' + codigo);
    console.log('Elige tu nueva contraseña en la página. Guarda en privado el nuevo código que te dará.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

renovar().catch((error) => {
  const ayuda = {
    ECONNREFUSED: 'Verifica que PostgreSQL esté iniciado y revisa DB_PORT en Backend/.env.',
    '28P01': 'Revisa DB_USER y DB_PASSWORD en Backend/.env.',
    '3D000': instalar,
    '42P01': instalar,
    '42501': 'El usuario de PostgreSQL no tiene permisos para esta operación.',
  };
  console.error(ayuda[error.code] || error.message);
  process.exitCode = 1;
});
