Clínica Privada
Proyecto académico con cuatro roles. La portada y las imágenes provienen del frontend original. El portal de React se comunica por Axios con una API NestJS. El backend usa PostgreSQL con SQL parametrizado y una carpeta por módulo.
Inicio en Windows
Proyecto probado con Node.js 24, npm y PostgreSQL 17. Descomprime el ZIP en una carpeta nueva. Abre dos ventanas de PowerShell en la carpeta Proyecto_Clinica, donde están Backend y Frontend. Si ya tienes el frontend abierto en el puerto 5173, puedes continuar con esa ventana.
Primera ventana · NestJS y PostgreSQL
Comprueba que el servidor de PostgreSQL esté iniciado. Si instalaste el servidor como servicio en Windows, el primer comando mostrará el nombre y el estado. En pgAdmin puedes consultar el puerto y el usuario en las propiedades de conexión del servidor.
Get-Service -Name 'postgresql*'
Test-NetConnection 127.0.0.1 -Port 5432
Con el puerto predeterminado debes obtener TcpTestSucceeded : True. Si el servicio está detenido, abre services.msc, busca PostgreSQL e inícialo. Si elegiste otro puerto durante la instalación, úsalo en la prueba y en DB_PORT.
Set-Location .\Backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
Escribe los datos del servidor de PostgreSQL. Sustituye el ejemplo de contraseña por la clave de tu usuario de PostgreSQL. Conserva las comillas si contiene espacios o el signo #. El archivo debe llamarse .env.
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD="tu_contraseña_de_PostgreSQL"
DB_NAME=clinica_privada
PORT=3001
COOKIE_SECURE=false
FRONTEND_ORIGIN=http://localhost:5173
Guarda y cierra el archivo. En esta misma terminal ejecuta cada comando y espera a que termine antes de pasar al siguiente.
npm ci --include=dev
npm run preparar -- --demo
npm run start:dev
El instalador se conecta a la base de mantenimiento postgres para crear clinica_privada si aún no existe. Si tu usuario carece del permiso de creación, crea antes una base vacía en pgAdmin con ese nombre y tu usuario como propietario. Una base existente debe tener los permisos para crear y usar tablas en el esquema public. Elige un nombre de base exclusivo para la clínica.

La preparación crea las tablas de BD.sql, los consultorios, las camas y las cuentas de demostración. Copia las contraseñas y códigos de recuperación cuando aparezcan en la terminal. Se generan al crear cada cuenta. Repetir el comando conserva los datos y las credenciales existentes. En una instalación donde solo quieras crear el administrador inicial, usa npm run preparar.
Panel	Cuenta de demostración
Administrador	admin@clinica.test
Recepción	recepcion@clinica.test
Médico de medicina general	medico@clinica.test
Médico suplente de la misma especialidad	medico2@clinica.test
Paciente	paciente@clinica.test
También se crean cuentas de cardiología, pediatría y traumatología. Para visualizar el gráfico desde el inicio, el paciente de demostración incluye una consulta atendida y una reserva pendiente en una base nueva. Los datos de demostración son ficticios. Para probar distintos roles a la vez puedes usar perfiles diferentes del navegador. Dos pestañas del mismo perfil comparten sesión.
Segunda ventana · React y Vite
Set-Location .\Frontend
npm ci --include=dev
npm run dev
Abre la clínica. El frontend envía las llamadas a /api al backend del puerto 3001. Si cambias ese puerto en Backend/.env, actualiza el destino del proxy en Frontend/vite.config.ts.
Recurso	Dirección local
Inicio	http://localhost:5173
Ingreso	http://localhost:5173/login
Swagger interactivo	http://localhost:5173/api/docs
OpenAPI en JSON	http://localhost:5173/api/docs-json
Salud de la API y la base	http://localhost:3001/api/salud
Para usar Swagger, inicia sesión en la aplicación y abre su documentación en el mismo host. El navegador enviará la cookie al probar los endpoints con Try it out.
Comprobar la conexión
Abre salud de la API. La respuesta {"estado":"ok"} confirma que NestJS pudo consultar PostgreSQL. El navegador usa el puerto 5173, la API el 3001 y PostgreSQL el 5432 por defecto.
- Vite muestra ECONNREFUSED en 3001. Revisa el último mensaje de la consola del backend. Una vez que NestJS indique Nest application successfully started, recarga la página de ingreso para obtener otro CAPTCHA.
- PostgreSQL rechaza la conexión. Verifica DB_HOST, DB_PORT y el estado del servicio.
- Error de autenticación. Revisa DB_USER y DB_PASSWORD. Usa la contraseña de la cuenta del servidor PostgreSQL.
- Base o tablas ausentes. Ejecuta npm run preparar -- --demo desde Backend con las mismas variables de conexión que usa la aplicación.
Para volver a usar el sistema después de la instalación, inicia PostgreSQL, ejecuta npm run start:dev desde Backend y npm run dev desde Frontend.
Prueba en el celular
Conecta el teléfono y la computadora a la misma red Wi-Fi. En Windows ejecuta ipconfig y busca la dirección IPv4 del adaptador Wi-Fi. En el navegador del celular abre http://IP-DE-TU-PC:5173. Si Windows pregunta, permite el acceso de Node a la red privada. El botón Menú abre la barra de navegación en una pantalla pequeña.
Funciones por rol
Rol	Acciones
Administrador	Crear, editar, desactivar y reactivar cuentas. Asignar especialidad y consultorio. Cambiar entre los roles administrativos de recepción y administración. Consultar agendas, aprobar o rechazar horarios y ausencias, designar suplentes, resolver incidencias, gestionar espacios, revisar la bitácora y descargar reportes.
Recepción	Registrar pacientes, consultar su ficha, reservar y confirmar citas, reprogramar, cancelar, registrar llegadas o inasistencias, ofrecer turnos en lista de espera, comunicar cambios, asignar camas y registrar salidas.
Médico	Ver su agenda, confirmar citas, proponer otro horario, iniciar y cerrar consultas, escribir un resumen y sugerir control, solicitar internación, indicar alta, solicitar cambios de horario o ausencias y consultar su reporte.
Paciente	Crear su cuenta, reservar y gestionar sus citas, responder propuestas, inscribirse en la lista de espera, aceptar turnos, ver sus avisos, actualizar su teléfono, consultar sus resúmenes y descargar constancias PDF o citas confirmadas en formato calendario.
Eliminación lógica. La cancelación de una cita registra motivo, fecha y estado Cancelada. Libera el turno y conserva el movimiento en el historial. Una cuenta desactivada conserva sus relaciones, pierde el acceso y puede reactivarse.

Recuperación de contraseña. En el registro, la aplicación entrega un código privado de un solo uso. En Olvidé mi contraseña, el usuario ingresa correo, código y clave nueva. El sistema renueva el código, cierra las sesiones previas y desbloquea la cuenta. Las claves se almacenan con bcrypt y los códigos mediante su hash. Guarda el nuevo código para una recuperación posterior.

Inicio de sesión. El CAPTCHA visual vence a los tres minutos y cada imagen sirve para un intento. Tres contraseñas erróneas consecutivas con un CAPTCHA válido bloquean esa cuenta durante 15 minutos. El bloqueo se controla en la base de datos. Las sesiones duran ocho horas. La bitácora registra ingreso, cierre manual y salida por vencimiento o revocación, junto con usuario, IP, navegador y fecha/hora. La interfaz presenta las horas de La Paz.
Recorrido breve para exponer
1. Entra como paciente y reserva con un profesional que tenga un turno disponible. Recepción verá la reserva como Pendiente.
2. Desde recepción confirma la cita. El paciente ya puede descargar el archivo de calendario. El día de la cita, registra su llegada para pasar a En sala.
3. Como médico inicia la consulta y ciérrala con un resumen. El paciente verá el resumen y podrá descargar su Constancia PDF. Desde recepción o administración se muestra el movimiento administrativo.
4. Para probar la internación, el médico la solicita desde una consulta iniciada o atendida. Recepción asigna una cama libre, el médico indica el alta y recepción registra la salida.
5. Para probar las suplencias, reserva con el médico de medicina general. Ese profesional solicita una ausencia sobre la fecha de la cita. El administrador revisa las citas afectadas y selecciona al suplente disponible. Recepción ve el aviso para comunicar el cambio.
6. En Reportes, selecciona un intervalo con citas. Compara el gráfico por estado con los totales del PDF. En Bitácora de acceso, filtra por ingreso o salida.
7. Para demostrar la baja lógica, cancela una cita pendiente con un motivo. Filtra la agenda por Cancelada y vuelve a consultar los turnos disponibles.
Ubicación del código
- Backend/BD.sql define las tablas, claves foráneas e índices.
- Backend/src/basededatos comparte el pool y las transacciones de PostgreSQL.
- Backend/src/clinica_usuario gestiona registro, CAPTCHA, login, bloqueo, sesiones y recuperación.
- Backend/src/clinica_empleados gestiona el directorio y las cuentas.
- Backend/src/citas valida disponibilidades, cambios de estado, propuestas y lista de espera.
- Backend/src/gestion gestiona horarios, suplencias, espacios, internaciones, avisos e incidencias.
- Backend/src/reportes genera los datos del gráfico, PDF, calendario y bitácora.
- Frontend/src/pages contiene las pantallas y formularios. Los comentarios explican las decisiones de cada flujo.
- Frontend/src/data/pacientes.ts permite recuperar fichas guardadas por la versión anterior en el mismo navegador y origen. En la pantalla de pacientes puedes completar el correo antes de registrar cada ficha en PostgreSQL.