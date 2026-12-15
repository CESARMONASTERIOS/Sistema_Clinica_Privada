// Ejecutar como operador de la base de datos. Este permiso no se expone como una API pública.
// Acciones: instalar, listar, otorgar ID, revocar ID.
const { Client } = require('pg');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
require('dotenv').config({ path: join(__dirname, '../.env'), quiet: true });

async function principal() {
  const [accion, numero] = process.argv.slice(2);
  const env = process.env;
  const db = new Client(
    env.DATABASE_URL
      ? { connectionString: env.DATABASE_URL }
      : {
          host: env.DB_HOST || '127.0.0.1',
          port: Number(env.DB_PORT || 5432),
          user: env.DB_USER || 'postgres',
          database: env.DB_NAME || 'clinica_privada',
          password: env.DB_PASSWORD || '',
          connectionTimeoutMillis: 8000,
        },
  );
  await db.connect();
  try {
    if (accion === 'listar') {
      const { rows } = await db.query(
        "SELECT id, nombre, apellido, correo, sistemas FROM usuarios WHERE activo AND rol='Administrador' ORDER BY id",
      );
      console.table(rows);
      return;
    }

    await db.query('BEGIN');
    if (accion === 'instalar') {
      // Ejecutar solamente el anexo en una clínica ya instalada. No reinicia las cuentas.
      const archivo = readFileSync(join(__dirname, '../BD.sql'), 'utf8');
      const inicio = archivo.indexOf('-- Recuperación por correo para Proyecto_Clinica');
      if (inicio < 0) throw Error('Falta el anexo en Backend/BD.sql.');
      await db.query(archivo.slice(inicio));
      console.log('Tablas y permiso de recuperación preparados.');
    } else {
      if (!['otorgar', 'revocar'].includes(accion) || !/^[1-9][0-9]*$/.test(numero || '')) {
        throw Error('Usa instalar, listar, otorgar ID o revocar ID.');
      }
      const conceder = accion === 'otorgar';
      const {
        rows: [u],
      } = await db.query(
        `UPDATE usuarios SET sistemas=$1 WHERE id=$2 AND activo AND rol='Administrador'
          RETURNING id,correo`,
        [conceder, numero],
      );
      if (!u) throw Error('El ID debe corresponder a un administrador activo.');
      await db.query(
        `INSERT INTO bitacora(usuario_id,evento,detalle,ip,navegador,momento)
         VALUES($1,'Sistemas',$2,host(inet_client_addr()),'Consola de administración',NOW())`,
        [
          u.id,
          conceder ? 'Permiso otorgado desde consola' : 'Permiso revocado desde consola',
        ],
      );
      console.log('Permiso de Sistemas actualizado para', u.correo);
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}
principal().catch((error) => {
  console.error('No se aplicó la operación.', error.code || error.message);
  process.exitCode = 1;
});