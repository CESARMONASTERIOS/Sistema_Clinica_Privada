// Ejecuta desde Proyecto_Clinica. No envía mensajes ni cambia las contraseñas de usuarios.
const { randomBytes } = require('node:crypto');
const { existsSync, writeFileSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const archivo = join(__dirname, '../..', '.env.correo');

async function main() {
  const existe = existsSync(archivo);
    if (!existe || !readFileSync(archivo, 'utf8').trim()) {
    // La firma de recuperación necesita su propia clave, independiente de Gmail y de PostgreSQL.
    const lineas = [
      'SMTP_HOST=smtp.gmail.com',
      'SMTP_PUERTO=465',
      'SMTP_USUARIO=',
      'SMTP_CLAVE=',
      'RECUPERACION_SECRETO=' + randomBytes(32).toString('hex'),
    ];
    writeFileSync(archivo, lineas.join('\n') + '\n', {
        flag: existe ? 'w' : 'wx',
        mode: 0o600
    });
    console.log('Se creó .env.correo. Completa solo SMTP_USUARIO y SMTP_CLAVE.');
  }
  if (!process.argv.includes('--verificar')) {
    console.log('Archivo privado ubicado en', archivo);
    return;
  }
  const e = require('dotenv').parse(readFileSync(archivo));
  if (
    !e.SMTP_USUARIO ||
    !e.SMTP_CLAVE ||
    !/^[0-9a-f]{64}$/i.test(e.RECUPERACION_SECRETO || '')
  ) {
    throw new Error('Configuración incompleta');
  }
  const port = Number(e.SMTP_PUERTO || 465);
  const smtp = require('nodemailer').createTransport({
    host: e.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: e.SMTP_USUARIO.trim(), pass: e.SMTP_CLAVE.replace(/\s/g, '') },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  try {
    await smtp.verify();
    console.log('Conexión SMTP y autenticación correctas. No se envió ningún mensaje.');
  } finally {
    smtp.close();
  }
}
// Mostramos los detalles del problema de conexión.
main().catch((err) => {
  console.error('ERROR DE CONEXIÓN CON GMAIL');
  console.error('Código:', err.code);
  console.error('Descripción:', err.message);
  console.error('Comando:', err.command);
  console.error('Código original:', err.originalCode);
  console.error('Código SMTP:', err.responseCode);

  process.exitCode = 1;
});