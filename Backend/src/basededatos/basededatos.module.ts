import 'dotenv/config';
import { Global, Module, Injectable, Inject, OnApplicationShutdown } from '@nestjs/common';
import { Pool, types, type PoolClient } from 'pg';

// PostgreSQL conserva una fecha de agenda sin zona horaria. React espera YYYY-MM-DD y HH:mm.
// Las marcas de auditoría usan TIMESTAMPTZ y se serializan en UTC.
types.setTypeParser(types.builtins.DATE, (valor: string) => valor);
types.setTypeParser(types.builtins.TIME, (valor: string) => valor.slice(0, 5));

export const BASEDEDATOS = 'BASEDEDATOS';
export type Conexion = Pool | PoolClient;

// Los valores viajan separados de las sentencias mediante los parámetros $1, $2, etc.
export async function filas<T = any>(
  db: Conexion,
  sql: string,
  datos: unknown[] = [],
): Promise<T[]> {
  const resultado = await db.query(sql, datos);
  return resultado.rows as T[];
}
export function escribir(db: Conexion, sql: string, datos: unknown[] = []) {
  return db.query(sql, datos);
}

// BEGIN y COMMIT siempre se ejecutan en la misma conexión que el resto del trabajo.
export async function transaccion<T>(
  pool: Pool,
  trabajo: (c: PoolClient) => Promise<T>,
  coordinar = false,
): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    if (coordinar) await c.query('SELECT id FROM coordinacion WHERE id=1 FOR UPDATE');
    const resultado = await trabajo(c);
    await c.query('COMMIT');
    return resultado;
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }
}
@Injectable()
class CerrarPool implements OnApplicationShutdown {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  async onApplicationShutdown() {
    await this.db.end();
  }
}
@Global()
@Module({
  providers: [
    {
      provide: BASEDEDATOS,
      useFactory: () => {
        const pool = new Pool({
          host: process.env.DB_HOST || '127.0.0.1',
          port: Number(process.env.DB_PORT || 5432),
          database: process.env.DB_NAME || 'clinica_privada',
          user: process.env.DB_USER || 'postgres',
          password: process.env.DB_PASSWORD || '',
          max: 10,
          connectionTimeoutMillis: 8000,
          options: '-c DateStyle=ISO,YMD',
        });
        pool.on('error', (e) =>
          console.error('Conexión PostgreSQL inactiva interrumpida:', e.message),
        );
        return pool;
      },
    },
    CerrarPool,
  ],
  exports: [BASEDEDATOS],
})
export class BaseDeDatosModule {}
