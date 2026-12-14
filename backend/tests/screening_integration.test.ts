import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgres://palmpulse_app:palmpulse_app_dev_pw@localhost:5432/palmpulse_test?sslmode=disable';
  process.env.JWT_ACCESS_SECRET = 'test_jwt_secret_key_at_least_32_characters_long';
  process.env.COOKIE_SECRET = 'test_cookie_secret_16_chars';
  process.env.BCRYPT_ROUNDS = '8';
});

import { pool } from '../src/database/pool';
import { runAndSaveScreening } from '../src/modules/screening/screening.service';

describe('Phase 4.6 Screening Integration & Fallback Tests', () => {
  let userId = '';
  let farmId = '';
  let obsId = '';

  beforeAll(async () => {
    const ts = Date.now();
    const u = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, 'hash', 'farmer') RETURNING id`,
      ['P46 User', `p46_${ts}@example.com`]
    );
    userId = u.rows[0].id;
    const f = await pool.query(`INSERT INTO farms (owner_user_id, name) VALUES ($1, 'P46 Farm') RETURNING id`, [userId]);
    farmId = f.rows[0].id;
    const o = await pool.query(
      `INSERT INTO observations (farm_id, reported_by_user_id, symptoms, idempotency_key, client_created_at)
       VALUES ($1, $2, '["yellowing_leaves"]'::jsonb, $3, NOW()) RETURNING id`,
      [farmId, userId, `p46-obs-${ts}`]
    );
    obsId = o.rows[0].id;
  });

  afterAll(async () => {
    delete process.env.AI_SERVICE_URL;
    vi.restoreAllMocks();
    await pool.end();
  });

  it('Falls back to parity-tested TypeScript rules when Python service is unreachable', async () => {
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:59999';
    const saved = await runAndSaveScreening({
      observationId: obsId,
      symptoms: ['yellowing_leaves', 'leaflet_flaccidity', 'leaflet_necrosis'],
      hasPalmId: true,
      hasLocation: true,
      hasMedia: false,
      recentObservationCount: 1,
      actorUserId: userId,
    });
    expect(saved.priority).toBe('urgent_review');
    expect(saved.rule_engine_version).toBe('rules-v1.0.0');
  });

  it('Rejects invalid Python response (isDiagnosis: true) and falls back safely', async () => {
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:8000';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          screeningVersion: 'rules-v1.0.0',
          priority: 'urgent_review',
          contributingFactors: [],
          missingInformation: [],
          reviewLabel: 'Confirmed',
          isDiagnosis: true, // invalid! must be false
        }),
      })
    );

    const saved = await runAndSaveScreening({
      observationId: obsId,
      symptoms: ['yellowing_leaves'],
      hasPalmId: true,
      hasLocation: true,
      hasMedia: false,
      recentObservationCount: 1,
      actorUserId: userId,
    });
    expect(saved.priority).toBe('attention');
    expect(saved.rule_engine_version).toBe('rules-v1.0.0');
  });
});
