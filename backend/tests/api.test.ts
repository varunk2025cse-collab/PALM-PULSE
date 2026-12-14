import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgres://palmpulse_app:palmpulse_app_dev_pw@localhost:5432/palmpulse_test?sslmode=disable';
  process.env.JWT_ACCESS_SECRET = 'test_jwt_secret_key_at_least_32_characters_long';
  process.env.COOKIE_SECRET = 'test_cookie_secret_16_chars';
  process.env.BCRYPT_ROUNDS = '8';
});

import { app } from '../src/app';
import { pool } from '../src/database/pool';

describe('PALMPULSE Phase 2 API & Security Tests', () => {
  const farmerAEmail = `farmerA_${Date.now()}@example.com`;
  const farmerBEmail = `farmerB_${Date.now()}@example.com`;
  let farmerACookie: string[] = [];
  let farmerBCookie: string[] = [];
  let farmerAFarmId = '';
  let farmerAPalmId = '';

  beforeAll(async () => {
    await pool.query('SELECT 1');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('GET /api/v1/health returns 200 and PostGIS version', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database.connected).toBe(true);
    expect(res.body.data.database.postgisVersion).toBeTruthy();
  });

  it('POST /api/v1/auth/register creates a farmer and ignores role escalation', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Farmer A',
      email: farmerAEmail,
      password: 'StrongPassword123',
      preferredLanguage: 'ta',
      role: 'system_admin', // should be ignored
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('farmer');
    farmerACookie = res.headers['set-cookie'] as unknown as string[];
    expect(farmerACookie).toBeDefined();
  });

  it('POST /api/v1/auth/register rejects duplicate email with 409', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Farmer A Dup',
      email: farmerAEmail,
      password: 'StrongPassword123',
    });
    expect(res.status).toBe(409);
  });

  it('GET /api/v1/auth/me rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/auth/me returns authenticated user', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', farmerACookie);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(farmerAEmail.toLowerCase());
  });

  it('POST /api/v1/farms creates an independent farm and POST /palms registers a palm', async () => {
    const farmRes = await request(app)
      .post('/api/v1/farms')
      .set('Cookie', farmerACookie)
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Pollachi Test Farm',
        village: 'Anaimalai',
        location: { type: 'Point', coordinates: [76.9325, 10.5825] },
        areaHectares: 2.5,
      });

    expect(farmRes.status).toBe(201);
    farmerAFarmId = farmRes.body.data.id;

    const palmRes = await request(app)
      .post(`/api/v1/farms/${farmerAFarmId}/palms`)
      .set('Cookie', farmerACookie)
      .set('Origin', 'http://localhost:5173')
      .send({
        palmTag: 'PALM-T01',
        variety: 'West Coast Tall',
        plantedYear: 2018,
      });

    expect(palmRes.status).toBe(201);
    farmerAPalmId = palmRes.body.data.id;
  });

  it('Cross-tenant isolation: Farmer B cannot access or update Farmer A independent farm or palm', async () => {
    const regB = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Farmer B',
      email: farmerBEmail,
      password: 'StrongPassword123',
    });
    expect(regB.status).toBe(201);
    farmerBCookie = regB.headers['set-cookie'] as unknown as string[];

    const getFarm = await request(app).get(`/api/v1/farms/${farmerAFarmId}`).set('Cookie', farmerBCookie);
    expect(getFarm.status).toBe(403);

    const patchFarm = await request(app)
      .patch(`/api/v1/farms/${farmerAFarmId}`)
      .set('Cookie', farmerBCookie)
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Hacked Farm' });
    expect(patchFarm.status).toBe(403);

    const getPalm = await request(app).get(`/api/v1/palms/${farmerAPalmId}`).set('Cookie', farmerBCookie);
    expect(getPalm.status).toBe(403);
  });

  it('PATCH /api/v1/users/me updates profile and rejects malformed UUIDs with 400', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', farmerACookie)
      .set('Origin', 'http://localhost:5173')
      .send({ fullName: 'Farmer A Updated', preferredLanguage: 'en' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.fullName).toBe('Farmer A Updated');

    const badUuidRes = await request(app).get('/api/v1/farms/not-a-uuid').set('Cookie', farmerACookie);
    expect(badUuidRes.status).toBe(400);

    const orgCreateRes = await request(app)
      .post('/api/v1/organizations')
      .set('Cookie', farmerACookie)
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Unauthorized Org', code: 'UNAUTH-01' });
    expect(orgCreateRes.status).toBe(403);
  });

  it('POST /api/v1/auth/logout revokes session token persistently in PostgreSQL', async () => {
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', farmerACookie)
      .set('Origin', 'http://localhost:5173');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(app).get('/api/v1/auth/me').set('Cookie', farmerACookie);
    expect(meAfterLogout.status).toBe(401);

    const revokedCount = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM revoked_tokens');
    expect(Number(revokedCount.rows[0].count)).toBeGreaterThanOrEqual(1);
  });

  it('Database connection uses least-privilege palmpulse_app role', async () => {
    const roleRes = await pool.query<{ current_user: string }>('SELECT current_user');
    expect(roleRes.rows[0].current_user).toBe('palmpulse_app');
  });

  it('CSRF protection rejects missing and untrusted Origins on cookie-authenticated state-changing requests', async () => {
    const missingOriginRes = await request(app)
      .post('/api/v1/farms')
      .set('Cookie', farmerBCookie)
      .send({ name: 'Missing Origin Farm' });
    expect(missingOriginRes.status).toBe(403);
    expect(missingOriginRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');

    const untrustedOriginRes = await request(app)
      .post('/api/v1/farms')
      .set('Cookie', farmerBCookie)
      .set('Origin', 'https://evil.example.com')
      .send({ name: 'CSRF Farm' });
    expect(untrustedOriginRes.status).toBe(403);
    expect(untrustedOriginRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');
  });

  it('Organization isolation: Org A cannot access Org B farms and inactive members are rejected', async () => {
    const ts = Date.now();
    const adminARes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Admin A',
      email: `adminA_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    const adminBRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Admin B',
      email: `adminB_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    const adminAId = adminARes.body.data.user.id;
    const adminBId = adminBRes.body.data.user.id;

    // Promote both to org_admin in DB for test setup
    await pool.query(`UPDATE users SET role = 'org_admin' WHERE id IN ($1, $2)`, [adminAId, adminBId]);
    const loginA = await request(app).post('/api/v1/auth/login').send({ email: `adminA_${ts}@example.com`, password: 'StrongPassword123' });
    const loginB = await request(app).post('/api/v1/auth/login').send({ email: `adminB_${ts}@example.com`, password: 'StrongPassword123' });
    const cookieA = loginA.headers['set-cookie'] as unknown as string[];
    const cookieB = loginB.headers['set-cookie'] as unknown as string[];

    const orgARes = await request(app).post('/api/v1/organizations').set('Cookie', cookieA).set('Origin', 'http://localhost:5173').send({ name: 'Org A', code: `ORGA-${ts}` });
    const orgBRes = await request(app).post('/api/v1/organizations').set('Cookie', cookieB).set('Origin', 'http://localhost:5173').send({ name: 'Org B', code: `ORGB-${ts}` });
    expect(orgARes.status).toBe(201);
    expect(orgBRes.status).toBe(201);

    const orgBId = orgBRes.body.data.id;
    const farmBRes = await request(app).post('/api/v1/farms').set('Cookie', cookieB).set('Origin', 'http://localhost:5173').send({
      name: 'Org B Farm',
      organizationId: orgBId,
    });
    expect(farmBRes.status).toBe(201);
    const farmBId = farmBRes.body.data.id;

    // Org A admin cannot read or update Org B farm
    const readOrgBFarm = await request(app).get(`/api/v1/farms/${farmBId}`).set('Cookie', cookieA);
    expect(readOrgBFarm.status).toBe(403);
    const patchOrgBFarm = await request(app).patch(`/api/v1/farms/${farmBId}`).set('Cookie', cookieA).set('Origin', 'http://localhost:5173').send({ name: 'Tampered' });
    expect(patchOrgBFarm.status).toBe(403);

    // Deactivate Admin B's membership -> rejected with 403
    await pool.query(`UPDATE organization_members SET is_active = FALSE WHERE organization_id = $1 AND user_id = $2`, [orgBId, adminBId]);
    const inactiveAccess = await request(app).get(`/api/v1/organizations/${orgBId}`).set('Cookie', cookieB);
    expect(inactiveAccess.status).toBe(403);
  });
});
