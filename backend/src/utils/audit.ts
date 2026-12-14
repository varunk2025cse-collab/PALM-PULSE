import { PoolClient } from 'pg';
import { pool } from '../database/pool';

export async function recordAuditLog(
  input: {
    actorUserId: string;
    action: string;
    entityType: string;
    entityId: string;
    details?: Record<string, unknown>;
  },
  client?: PoolClient
): Promise<void> {
  const executor = client ?? pool;
  await executor.query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [input.actorUserId, input.action, input.entityType, input.entityId, JSON.stringify(input.details ?? {})]
  );
}
