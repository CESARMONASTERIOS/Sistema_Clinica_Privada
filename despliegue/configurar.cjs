// =============================================
// CONFIGURACIÓN INICIAL DE LA CLÍNICA
// =============================================

// Este archivo genera las credenciales iniciales
// para ejecutar el proyecto con Docker.

// Se ejecuta desde la carpeta Proyecto_Clinica.


// Importamos las herramientas de Node.js
// para generar valores aleatorios seguros.
const { randomBytes } = require('node:crypto');


// Herramientas para comprobar y crear archivos.
const {
  existsSync,
  writeFileSync
} = require('node:fs');


// Herramienta para trabajar con rutas.
const { join } = require('node:path');


// =============================================
// CONFIGURACIÓN DEL ENTORNO
// =============================================

// Detectamos si estamos preparando el proyecto
// para un servidor en la nube.
const nube = process.argv.includes('--nube');


// Seleccionamos el archivo de configuración.
//
// Docker local utiliza .env.contenedores
// El servidor utiliza .env.nube

const destino = join(
  __dirname,
  '..',
  nube ? '.env.nube' : '.env.contenedores'
);


// =============================================
// GENERADOR DE VALORES ALEATORIOS
// =============================================

// Generamos valores aleatorios utilizando
// el módulo crypto de Node.js.

const secreto = (n) => {
  return randomBytes(n).toString('hex');
};


// =============================================
// CONSERVAR CONTRASEÑAS EXISTENTES
// =============================================

// Si ya existe el archivo, conservamos
// los correos y contraseñas personalizados.

if (existsSync(destino)) {

  console.log(
    'El archivo ya existe. Se conservaron los datos de acceso en',
    destino
  );

  // Finalizamos sin sobrescribir el archivo.
  process.exit(0);
}


// Arreglo donde almacenaremos las variables
// de configuración del sistema.
const datos = [];


// =============================================
// CREAR CUENTAS INICIALES
// =============================================

// Esta función recibe el prefijo del usuario
// y su dirección de correo electrónico.
//
// Ejemplo de variables generadas.
//
// ADMIN_CORREO
// ADMIN_CLAVE
//
// Los códigos de recuperación se generan
// cuando el usuario solicita recuperar su clave.

function cuenta(prefijo, correo) {

  // Guardamos el correo electrónico.
  datos.push(
    prefijo + '_CORREO=' + correo
  );


  // Generamos una contraseña inicial aleatoria.
  datos.push(
    prefijo + '_CLAVE=Cp!' + secreto(14)
  );
}


// =============================================
// CUENTA DEL ADMINISTRADOR
// =============================================

cuenta(
  'ADMIN',
  'administracion@clinica.test'
);


// =============================================
// CONFIGURACIÓN PARA SERVIDOR EN LA NUBE
// =============================================

if (nube) {

  // Las cookies viajarán mediante HTTPS.
  datos.push('COOKIE_SECURE=true');

} else {

  // ===========================================
  // CONFIGURACIÓN PARA DOCKER LOCAL
  // ===========================================

  // Generamos la contraseña de PostgreSQL
  // para el contenedor de la base de datos.
  datos.push(
    'DB_PASSWORD=' + secreto(24)
  );


  // ===========================================
  // CUENTA DEL MÉDICO
  // ===========================================

  cuenta(
    'MEDICO',
    'daniela.rios@clinica.test'
  );


  // ===========================================
  // CUENTA DE RECEPCIÓN
  // ===========================================

  cuenta(
    'RECEPCION',
    'laura.vargas@clinica.test'
  );


  // ===========================================
  // CUENTA DEL PACIENTE
  // ===========================================

  cuenta(
    'PACIENTE',
    'andres.flores@clinica.test'
  );
}


// =============================================
// CREAR ARCHIVO DE CONFIGURACIÓN
// =============================================

// Guardamos cada variable en una línea.
//
// mode controla los permisos del archivo.
// flag wx evita sobrescribir un archivo existente.

writeFileSync(

  destino,

  datos.join('\n') + '\n',

  {
    mode: 0o600,
    flag: 'wx'
  }

);


// =============================================
// MENSAJES DE CONFIRMACIÓN
// =============================================

console.log(
  'Abre el archivo privado de credenciales en',
  destino
);

console.log(
  'Guárdalo fuera de GitHub y no muestres su contenido en capturas.'
);