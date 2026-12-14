import { checkDatabaseHealth } from '../../database/pool';

export async function getHealthStatus() {
  const db = await checkDatabaseHealth();
  return {
    status: db.connected ? 'ok' : 'degraded',
    apiVersion: 'v1',
    timestamp: new Date().toISOString(),
    database: {
      connected: db.connected,
      postgisVersion: db.postgisVersion,
    },
  };
}
