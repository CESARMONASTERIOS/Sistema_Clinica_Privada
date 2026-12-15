// Se ejecuta dentro de la imagen. La base debe existir en PostgreSQL o Neon.
// Se utiliza el esquema del proyecto antiguo sin crear ni eliminar bases de datos.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { setTimeout: esperar } = require('node:timers/promises');
const { Client } = require('pg');
const { hashClave } = require('./dist/comun.js');
const env = process.env;

async function conectar() {
  const datos = env.DATABASE_URL
    ? { connectionString: env.DATABASE_URL }
    : {
        host: env.DB_HOST,
        port: Number(env.DB_PORT || 5432),
        database: env.DB_NAME,
        user: env.DB_USER,
        password: env.DB_PASSWORD,
      };

  // En Kubernetes, los dos pods pueden empezar al mismo tiempo.
  for (let intento = 1; intento <= 30; intento++) {
    const cliente = new Client({ ...datos, connectionTimeoutMillis: 8000 });
    try {
      await cliente.connect();
      return cliente;
    } catch (error) {
      await cliente.end().catch(() => {});
      if (intento === 30 || ['28P01', '3D000'].includes(error.code)) throw error;
      await esperar(2000);
    }
  }
}

async function alta(db, prefijo, nombre, apellido, rol) {
  const correo = env[prefijo + '_CORREO']?.trim().toLowerCase();
  const clave = env[prefijo + '_CLAVE'];
  if (!correo || !clave) {
    throw new Error('Faltan o son incorrectas las variables de ' + prefijo);
  }

  // Los códigos temporales solo se generan al solicitar la recuperación.
  const resultado = await db.query(
    `INSERT INTO usuarios(nombre, apellido, correo, rol, clave_hash)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [nombre, apellido, correo, rol, await hashClave(clave)],
  );
  return resultado.rows[0].id;
}

async function iniciar() {
  const db = await conectar();
  try {
    await db.query('BEGIN');
    // Dos réplicas no deben crear las mismas cuentas al mismo tiempo.
    await db.query('SELECT pg_advisory_xact_lock(580124)');
    await db.query(readFileSync(join(__dirname, 'BD.sql'), 'utf8'));
    const usuarios = await db.query('SELECT 1 FROM usuarios LIMIT 1');
    if (usuarios.rowCount === 0) {
      await alta(db, 'ADMIN', 'Sofía', 'Molina', 'Administrador');
      // Solo la demostración local recibe otras tres cuentas de prueba.
      if (env.MEDICO_CORREO && !env.DATABASE_URL) {
        await alta(db, 'RECEPCION', 'Laura', 'Vargas', 'Recepción');
        await alta(db, 'PACIENTE', 'Andrés', 'Flores', 'Paciente');
        const id = await alta(db, 'MEDICO', 'Daniela', 'Ríos', 'Médico');
        await db.query(
          `UPDATE usuarios SET especialidad='Medicina General',
             consultorio_id=(SELECT id FROM espacios WHERE nombre='Consultorio 01')
           WHERE id=$1`, [id],
        );
        await db.query(
          `INSERT INTO horarios(medico_id, dia, inicio, fin, minutos)
           SELECT $1, dia, '08:00', '16:00', 30 FROM generate_series(1,5) AS dia`,
          [id],
        );
      }
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await db.end();
  }

  // La API arranca después de que el esquema y las cuentas estén listos.
  require('./dist/main.js');
}

iniciar().catch((error) => {
  console.error('Falló la preparación de la clínica.', error.code || error.message);
  process.exitCode = 1;
});