// Recuperación de la cuenta de demostración. Guardar en Backend/scripts.
// Node abre un formulario de Windows. No lee datos del teclado de la consola.
const { join } = require('node:path');
const { createRequire } = require('node:module');
const { spawnSync } = require('node:child_process');
const base = join(__dirname, '..');
const cargar = createRequire(join(base, 'package.json'));
const correo = 'admin@clinica.test';

function pedirClave() {
  if (process.platform !== 'win32') throw Error('Esta ventana se ejecuta en Windows.');
  // El programa de la ventana es fijo. No contiene ni recibe claves por argumentos.
  const interfaz = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
[System.Windows.Forms.Application]::EnableVisualStyles()
$f = [System.Windows.Forms.Form]::new()
$f.Text = 'Clínica Privada | Recuperación local'
$f.Font = [System.Drawing.Font]::new('Segoe UI', 10)
$f.AutoScaleMode = [System.Windows.Forms.AutoScaleMode]::Dpi
$f.AutoScaleDimensions = [System.Drawing.SizeF]::new(96,96)
$f.ClientSize = [System.Drawing.Size]::new(500,385)
$f.StartPosition = 'CenterScreen'
$f.FormBorderStyle = 'FixedDialog'
$f.MaximizeBox = $false
$f.MinimizeBox = $false
$f.BackColor = [System.Drawing.Color]::White

function Etiqueta($texto, $y, $alto) {
  $l = [System.Windows.Forms.Label]::new()
  $l.Text = $texto
  $l.SetBounds(24, $y, 450, $alto)
  $f.Controls.Add($l)
}

function Campo($y) {
  $c = [System.Windows.Forms.TextBox]::new()
  $c.UseSystemPasswordChar = $true
  $c.SetBounds(24, $y, 450, 30)
  $f.Controls.Add($c)
  return $c
}

Etiqueta 'Administrador de Sistemas  |  admin@clinica.test' 18 28
Etiqueta 'El cambio cerrará las sesiones de esta cuenta en la base local. Conservarás el permiso de Sistemas.' 50 54
Etiqueta 'Nueva contraseña' 110 24
$primera = Campo 135
Etiqueta 'Repite la contraseña' 175 24
$segunda = Campo 200
Etiqueta 'Usa al menos 8 caracteres. Puedes combinar letras y números. El límite es de 72 bytes.' 240 52

$cancelar = [System.Windows.Forms.Button]::new()
$cancelar.Text = 'Cancelar'
$cancelar.SetBounds(153, 322, 110, 38)
$cancelar.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
$f.Controls.Add($cancelar)
$f.CancelButton = $cancelar
$guardar = [System.Windows.Forms.Button]::new()
$guardar.Text = 'Cambiar contraseña'
$guardar.SetBounds(273, 322, 201, 38)
$guardar.BackColor = [System.Drawing.Color]::FromArgb(14,96,115)
$guardar.ForeColor = [System.Drawing.Color]::White
$guardar.FlatStyle = 'Flat'
$f.Controls.Add($guardar)

$guardar.Add_Click({
  if ($primera.Text -cne $segunda.Text) {
    [void][System.Windows.Forms.MessageBox]::Show($f, 'Las contraseñas no coinciden.', 'Revisa los campos')
    $segunda.Clear()
    [void]$segunda.Focus()
    return
  }
  $valor = $primera.Text
  $grupos = 0
  foreach ($patron in @('[a-z]','[A-Z]','[0-9]','[^a-zA-Z0-9\s]')) {
    if ($valor -cmatch $patron) { $grupos++ }
  }
  if ($valor.Length -lt 8 -or [System.Text.Encoding]::UTF8.GetByteCount($valor) -gt 72 -or $grupos -lt 2) {
    [void][System.Windows.Forms.MessageBox]::Show($f, 'Usa al menos 8 caracteres, combina letras y números y respeta el máximo de 72 bytes.', 'Revisa la contraseña')
    [void]$primera.Focus()
    return
  }
  $f.DialogResult = [System.Windows.Forms.DialogResult]::OK
})
$f.Add_Shown({ $f.Activate(); [void]$primera.Focus() })
try {
  if ($f.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    # La salida se dirige a una tubería privada del proceso Node.
    [Console]::Write($primera.Text)
  }
} finally {
  $primera.Clear()
  $segunda.Clear()
  $f.Dispose()
}`;

  const exe = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const salida = spawnSync(exe, ['-NoProfile', '-NonInteractive', '-STA', '-Command', interfaz], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (salida.error || salida.status !== 0) {
    throw Error('No se pudo abrir el formulario de Windows. La cuenta sigue igual.');
  }
  if (!salida.stdout.length) return null;
  const clave = salida.stdout.toString('utf8');
  salida.stdout.fill(0);
  return clave;
}

async function main() {
  const { Client } = cargar('pg');
  const entorno = cargar('dotenv').config({ path: join(base, '.env'), quiet: true });
  if (entorno.error) throw Error('Guarda el archivo en Backend/scripts y comprueba Backend/.env.');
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

// Solicitamos la contraseña mostrando asteriscos.
const { password } = cargar('@inquirer/prompts');
const opciones = { mask: '*', toggleMask: false };

const clave = await password({
  ...opciones,
  message: 'Nueva contraseña'
});

if (!clave) return console.log('Operación cancelada.');

// Confirmamos que ambas contraseñas coincidan.
const repetir = await password({
  ...opciones,
  message: 'Repite la contraseña'
});

if (clave !== repetir) {
  throw Error('Las contraseñas no coinciden.');
}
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
    ? 'Guarda el archivo en Backend/scripts. Si falta dist, ejecuta npm --prefix .\\Backend run build.'
    : error.code || error.message;
  console.error('No se completó la operación.', mensaje);
  process.exitCode = 1;
});
