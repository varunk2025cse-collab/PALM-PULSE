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

const ORIGIN = 'http://localhost:5173';

describe('Phase 5 Geospatial Intelligence & Privacy Tests', () => {
  const ts = Date.now();
  let farmerACookie: string[] = [];
  let farmerBCookie: string[] = [];
  let farmAId = '';
  let caseAId = '';

  beforeAll(async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Geo Farmer A',
      email: `geoA_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    farmerACookie = regA.headers['set-cookie'] as unknown as string[];

    const regB = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Geo Farmer B',
      email: `geoB_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    farmerBCookie = regB.headers['set-cookie'] as unknown as string[];

    const farmRes = await request(app)
      .post('/api/v1/farms')
      .set('Cookie', farmerACookie)
      .set('Origin', ORIGIN)
      .send({
        name: 'Geo Synthetic Farm A',
        location: { type: 'Point', coordinates: [76.9325, 10.5825] },
      });
    farmAId = farmRes.body.data.id;

    const caseRes = await request(app)
      .post('/api/v1/cases')
      .set('Cookie', farmerACookie)
      .set('Origin', ORIGIN)
      .send({ farmId: farmAId, priority: 'high', suspectedCondition: 'Synthetic test case' });
    caseAId = caseRes.body.data.id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('GET /api/v1/geospatial/cases returns GeoJSON FeatureCollection for owner and excludes PII', async () => {
    const res = await request(app)
      .get('/api/v1/geospatial/cases?west=76.8&south=10.4&east=77.1&north=10.8')
      .set('Cookie', farmerACookie);
    expect(res.status).toBe(200);
    expect(res.body.data.type).toBe('FeatureCollection');
    const found = res.body.data.features.find((f: { id: string }) => f.id === caseAId);
    expect(found).toBeDefined();
    expect(found.properties.email).toBeUndefined();
    expect(found.properties.phone).toBeUndefined();
  });

  it('Independent farm privacy: Farmer B cannot see Farmer A case on map or by direct ID', async () => {
    const mapRes = await request(app)
      .get('/api/v1/geospatial/cases?west=76.8&south=10.4&east=77.1&north=10.8')
      .set('Cookie', farmerBCookie);
    expect(mapRes.status).toBe(200);
    const leaked = mapRes.body.data.features.find((f: { id: string }) => f.id === caseAId);
    expect(leaked).toBeUndefined();

    const directRes = await request(app).get(`/api/v1/geospatial/cases/${caseAId}`).set('Cookie', farmerBCookie);
    expect(directRes.status).toBe(403);
  });

  it('Rejects invalid bounding box (south > north) with 400', async () => {
    const res = await request(app)
      .get('/api/v1/geospatial/cases?west=76.8&south=11.0&east=77.1&north=10.0')
      .set('Cookie', farmerACookie);
    expect(res.status).toBe(400);
  });

  it('GET /api/v1/geospatial/nearby-cases uses PostGIS ST_DWithin', async () => {
    const res = await request(app)
      .get('/api/v1/geospatial/nearby-cases?lat=10.5825&lon=76.9325&radiusKm=5')
      .set('Cookie', farmerACookie);
    expect(res.status).toBe(200);
    expect(res.body.data.features.some((f: { id: string }) => f.id === caseAId)).toBe(true);
  });

  it('GET /api/v1/geospatial/summary separates statuses and includes disclaimer', async () => {
    const res = await request(app).get('/api/v1/geospatial/summary').set('Cookie', farmerACookie);
    expect(res.status).toBe(200);
    expect(res.body.data.suspected_count).toBeGreaterThanOrEqual(1);
    expect(res.body.data.disclaimer).toContain('does not confirm disease');
  });

  it('GET /api/v1/geospatial/concentrations uses ST_SnapToGrid and enforces minGroupThreshold', async () => {
    // Create a second case on farmAId so grid cell has >= 2 cases
    await request(app)
      .post('/api/v1/cases')
      .set('Cookie', farmerACookie)
      .set('Origin', ORIGIN)
      .send({ farmId: farmAId, priority: 'medium', suspectedCondition: 'Second synthetic case' });

    const resA = await request(app).get('/api/v1/geospatial/concentrations').set('Cookie', farmerACookie);
    expect(resA.status).toBe(200);
    expect(resA.body.data.algorithm).toBe('postgis_st_snap_to_grid');
    expect(resA.body.data.groups.length).toBeGreaterThanOrEqual(1);
    expect(resA.body.data.groups[0].suspected_count).toBeGreaterThanOrEqual(2);

    // Farmer B sees 0 groups for Farmer A's private farm
    const resB = await request(app).get('/api/v1/geospatial/concentrations').set('Cookie', farmerBCookie);
    expect(resB.status).toBe(200);
    expect(resB.body.data.groups.length).toBe(0);
  });
});
