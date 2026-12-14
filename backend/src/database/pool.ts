import { Pool } from 'pg';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  logger.error({ err: err.message }, 'Unexpected PostgreSQL pool error');
});

export async function checkDatabaseHealth(): Promise<{ connected: boolean; postgisVersion: string | null }> {
  try {
    await pool.query('SELECT 1');
    const postgisRes = await pool.query<{ version: string }>('SELECT PostGIS_Version() AS version');
    return {
      connected: true,
      postgisVersion: postgisRes.rows[0]?.version ?? null,
    };
  } catch {
    return {
      connected: false,
      postgisVersion: null,
    };
  }
}
