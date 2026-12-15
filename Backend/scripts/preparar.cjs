// Instalación local con PostgreSQL. La contraseña de conexión se toma de Backend/.env.
require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.DB_NAME || 'clinica_privada';
const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  connectionTimeoutMillis: 8000,
};

// CREATE DATABASE se ejecuta desde una conexión de mantenimiento fuera de la transacción.
async function abrirBase() {
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(base))
    throw Error('Revisa DB_NAME. Usa letras, dígitos y guion bajo.');
  const db = new Client({ ...config, database: base });
  try {
    await db.connect();
    return db;
  } catch (error) {
    await db.end().catch(() => {});
    if (error.code !== '3D000') throw error;
  }
  const mantenimiento = new Client({ ...config, database: 'postgres' });
  try {
    await mantenimiento.connect();
    // Los identificadores se validan arriba. Las consultas de datos siempre usan parámetros.
    await mantenimiento.query(
      'CREATE DATABASE "' + base + "\" ENCODING 'UTF8' TEMPLATE template0",
    );
  } catch (error) {
    if (error.code === '42501')
      throw Error(
        'Crea la base ' +
          base +
          ' en pgAdmin con tu usuario como propietario y repite npm run preparar -- --demo.',
      );
    if (error.code !== '42P04') throw error;
  } finally {
    await mantenimiento.end();
  }
  const nueva = new Client({ ...config, database: base });
  await nueva.connect();
  return nueva;
}

// Dos citas de ejemplo permiten ver el gráfico al instalar la demostración.
async function citasDeMuestra(db, pacienteId) {
  const {
    rows: [medico],
  } = await db.query(
    "SELECT id,consultorio_id FROM usuarios WHERE correo='medico@clinica.test' AND rol='Médico' AND activo",
  );
  if (!medico) return;
  const local = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz' }).format(
    new Date(),
  );
  for (const paso of [-1, 1]) {
    const fecha = new Date(local + 'T12:00:00Z');
    do {
      fecha.setUTCDate(fecha.getUTCDate() + paso);
    } while ([0, 6].includes(fecha.getUTCDay()));
    const dia = fecha.toISOString().slice(0, 10);
    await db.query(
      `INSERT INTO citas(paciente_id,medico_id,consultorio_id,fecha,hora,fin,estado,resumen)
      VALUES($1,$2,$3,$4,'10:00','10:30',$5,$6)`,
      [
        pacienteId,
        medico.id,
        medico.consultorio_id,
        dia,
        paso < 0 ? 'Atendida' : 'Pendiente',
        paso < 0 ? 'Atención de demostración completada.' : '',
      ],
    );
  }
}

async function preparar() {
  const demo = process.argv.includes('--demo');
  const db = await abrirBase();
  const credenciales = [];
  try {
    await db.query('BEGIN');
    // Coordina instalaciones simultáneas sobre la misma base.
    await db.query("SELECT pg_advisory_xact_lock(hashtext('clinica_privada_instalacion'))");
    await db.query(fs.readFileSync(path.join(__dirname, '../BD.sql'), 'utf8'));
    await db.query('SELECT id FROM coordinacion WHERE id=1 FOR UPDATE');
    const {
      rows: [{ vacia }],
    } = await db.query('SELECT NOT EXISTS (SELECT 1 FROM usuarios) AS vacia');
    const cuentas = [['Administrador', 'Administración', 'Clínica', 'admin@clinica.test']];
    if (demo)
      cuentas.push(
        ['Recepción', 'Lucía', 'Flores', 'recepcion@clinica.test'],
        [
          'Médico',
          'Daniela',
          'Ríos',
          'medico@clinica.test',
          'Medicina General',
          'Consultorio 01',
        ],
        [
          'Médico',
          'Laura',
          'Vega',
          'medico2@clinica.test',
          'Medicina General',
          'Consultorio 02',
        ],
        [
          'Médico',
          'Gabriel',
          'Paz',
          'cardiologia@clinica.test',
          'Cardiología',
          'Consultorio 03',
        ],
        ['Médico', 'Elena', 'Soto', 'pediatria@clinica.test', 'Pediatría', 'Consultorio 04'],
        ['Médico', 'Mario', 'Salas', 'trauma@clinica.test', 'Traumatología', 'Consultorio 05'],
        ['Paciente', 'Valeria', 'Rojas', 'paciente@clinica.test'],
      );
    for (const [rol, nombre, apellido, correo, especialidad, consultorio] of cuentas) {
      const existe = await db.query('SELECT id FROM usuarios WHERE correo=$1', [correo]);
      if (existe.rowCount) continue;
      const clave = 'Cp!' + crypto.randomBytes(9).toString('hex');
      const codigo = crypto.randomBytes(16).toString('hex');
      const {
        rows: [usuario],
      } = await db.query(
        `INSERT INTO usuarios(rol,nombre,apellido,correo,especialidad,consultorio_id,clave_hash,recuperacion_hash)
     VALUES($1,$2,$3,$4,$5,(SELECT id FROM espacios WHERE nombre=$6 AND tipo='Consultorio'),$7,$8)
     RETURNING id`,
        [
          rol,
          nombre,
          apellido,
          correo,
          especialidad ?? null,
          consultorio ?? null,
          await bcrypt.hash(clave, 12),
          crypto.createHash('sha256').update(codigo).digest('hex'),
        ],
      );
      if (rol === 'Médico') {
        await db.query(
          `INSERT INTO horarios(medico_id,dia,inicio,fin,minutos)
      SELECT $1,dia,'08:00','18:00',30 FROM generate_series(1,5) AS dias(dia)`,
          [usuario.id],
        );
      }
      if (rol === 'Paciente' && vacia) await citasDeMuestra(db, usuario.id);
      credenciales.push(
        rol + ' | ' + correo + ' | contraseña: ' + clave + ' | recuperación: ' + codigo,
      );
    }
    await db.query('COMMIT');
    console.log('PostgreSQL listo. Base: ' + base + '.');
    if (credenciales.length) {
      console.log('Guarda estas credenciales en privado. Solo se muestran al crear la cuenta.');
      for (const linea of credenciales) console.log(linea);
    } else console.log('Las cuentas ya existen. Se conservaron sus credenciales.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}
preparar().catch((error) => {
  const pistas = {
    ECONNREFUSED:
      'PostgreSQL no responde en ' +
      config.host +
      ':' +
      config.port +
      '. Revisa el servicio y DB_PORT.',
    '28P01': 'Revisa el usuario y la contraseña de PostgreSQL en Backend/.env.',
    42501: 'El usuario de PostgreSQL necesita permisos sobre la base y el esquema public.',
  };
  console.error(pistas[error.code] || error.message);
  process.exitCode = 1;
});
