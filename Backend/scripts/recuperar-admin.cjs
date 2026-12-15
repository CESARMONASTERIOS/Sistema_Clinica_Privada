// Ejecutar desde Proyecto_Clinica con Node.js. Solo para el administrador de la demo local.
const { join } = require('node:path');
const { createRequire } = require('node:module');
const { Writable } = require('node:stream');
const { createInterface } = require('node:readline/promises');

const base = join(process.cwd(), 'Backend');
const cargar = createRequire(join(base, 'package.json'));
const correo = 'admin@clinica.test';

// El usuario escribe en la terminal. Las contraseñas no se muestran ni se guardan en el historial.
async function pedirClave() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error('Usa una terminal interactiva.');
  const salida = new Writable({ write(datos, codificacion, listo) { listo(); } });
  const entrada = createInterface({ input: process.stdin, output: salida, terminal: true, historySize: 0 });
  entrada.on('SIGINT', () => entrada.close());
  try {
    console.log('Para cambiar la contraseña de esta cuenta, escribe SI y pulsa Enter. Enter solo cancela.');
    if ((await entrada.question('')).trim() !== 'SI') return null;
    console.log('Nueva contraseña (8 a 72 bytes, combina letras y números). La escritura estará oculta.');
    const clave = await entrada.question('');
    console.log('Repite la contraseña y pulsa Enter.');
    if (clave !== await entrada.question('')) throw Error('Las contraseñas no coinciden.');
    return clave;
  } finally {
    entrada.close();
    process.stdin.pause();
  }
}

async function main() {
  const { Client } = cargar('pg');
  const entorno = cargar('dotenv').config({ path: join(base, '.env'), quiet: true });
  if (entorno.error) throw Error('Ejecuta desde Proyecto_Clinica y comprueba Backend/.env.');
  const e = process.env;
  const host = e.DB_HOST || '127.0.0.1';
  const database = e.DB_NAME || 'clinica_privada';
  if (e.NODE_ENV === 'production' || e.DATABASE_URL || database !== 'clinica_privada' ||
      !['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw Error('Esta utilidad solo acepta la base local clinica_privada de Windows.');
  }

  // Reutiliza la validación, el hash y el cierre de sesiones del backend compilado.
  const { hashClave, revocar } = cargar('./dist/comun.js');
  const db = new Client({
    host, database, port: Number(e.DB_PORT || 5432), user: e.DB_USER || 'postgres',
    password: e.DB_PASSWORD || '', connectionTimeoutMillis: 8000, statement_timeout: 10000,
  });
  await db.connect();
  try {
    const filtro = "id=1 AND correo=$1 AND rol='Administrador' AND activo AND sistemas";
    const { rows: [u] } = await db.query(`
      SELECT id, correo, sistemas, fallos, bloqueo > NOW() AS bloqueado, xmin::text AS version
      FROM usuarios WHERE ${filtro}`, [correo]);
    if (!u) throw Error('No coincide el administrador activo de Sistemas con ID 1. Revisa la base.');
    console.log('Base:', database, '| ID:', u.id, '| Cuenta:', u.correo, '| Sistemas:', u.sistemas);
    console.log('Fallos:', u.fallos, '| Bloqueado:', Boolean(u.bloqueado));

    const clave = await pedirClave();
    if (clave === null) return console.log('Cancelado. No se realizaron cambios.');
    const hash = await hashClave(clave);

    // Si la cuenta cambió desde la consulta inicial, cancelamos la operación.
    await db.query('BEGIN');
    const cambio = await db.query(`
      UPDATE usuarios SET clave_hash=$2, recuperacion_hash=NULL, fallos=0, bloqueo=NULL
      WHERE ${filtro} AND xmin::text=$3`, [correo, hash, u.version]);
    if (cambio.rowCount !== 1) throw Error('La cuenta cambió. Vuelve a comprobarla.');
    await db.query('DELETE FROM recuperaciones WHERE usuario_id=$1', [u.id]);
    await revocar(db, u.id, 'Restablecimiento local de la contraseña');
    await db.query(`
      INSERT INTO bitacora(usuario_id,evento,detalle,ip,navegador,momento)
      VALUES($1,'recuperación','Clave de demostración restablecida por operador local',
             host(inet_client_addr()),'Consola de administración',NOW())`, [u.id]);
    await db.query('COMMIT');
    console.log('Contraseña actualizada. Se conservó el permiso de Sistemas.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

main().catch(error => {
  const mensaje = error.code === 'MODULE_NOT_FOUND'
    ? 'Comprueba la carpeta Proyecto_Clinica y ejecuta npm --prefix .\\Backend run build.'
    : error.code || error.message;
  console.error('No se completó la operación.', mensaje);
  process.exitCode = 1;
});
