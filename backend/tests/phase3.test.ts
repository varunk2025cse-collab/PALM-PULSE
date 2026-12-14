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
import { evaluateObservationRules, RULE_ENGINE_VERSION } from '../src/modules/screening/screening.rules';

const ORIGIN = 'http://localhost:5173';

describe('PALMPULSE Phase 3 Observation & Field Intelligence Tests', () => {
  const ts = Date.now();
  let farmerCookie: string[] = [];
  let officerCookie: string[] = [];
  let expertCookie: string[] = [];
  let otherFarmerCookie: string[] = [];

  let orgId = '';
  let farmId = '';
  let palmId = '';
  let obsId = '';
  let caseId = '';

  beforeAll(async () => {
    const regFarmer = await request(app).post('/api/v1/auth/register').send({
      fullName: 'P3 Farmer',
      email: `p3_farmer_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    farmerCookie = regFarmer.headers['set-cookie'] as unknown as string[];

    const regOther = await request(app).post('/api/v1/auth/register').send({
      fullName: 'P3 Other Farmer',
      email: `p3_other_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    otherFarmerCookie = regOther.headers['set-cookie'] as unknown as string[];

    const regOfficer = await request(app).post('/api/v1/auth/register').send({
      fullName: 'P3 Officer',
      email: `p3_officer_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    const officerId = regOfficer.body.data.user.id;

    const regExpert = await request(app).post('/api/v1/auth/register').send({
      fullName: 'P3 Expert',
      email: `p3_expert_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    const expertId = regExpert.body.data.user.id;

    await pool.query(`UPDATE users SET role = 'field_officer' WHERE id = $1`, [officerId]);
    await pool.query(`UPDATE users SET role = 'expert' WHERE id = $1`, [expertId]);

    const loginOfficer = await request(app).post('/api/v1/auth/login').send({ email: `p3_officer_${ts}@example.com`, password: 'StrongPassword123' });
    officerCookie = loginOfficer.headers['set-cookie'] as unknown as string[];

    const loginExpert = await request(app).post('/api/v1/auth/login').send({ email: `p3_expert_${ts}@example.com`, password: 'StrongPassword123' });
    expertCookie = loginExpert.headers['set-cookie'] as unknown as string[];

    // Create org, add farmer/officer/expert as members
    const orgRes = await pool.query(
      `INSERT INTO organizations (name, code) VALUES ($1, $2) RETURNING id`,
      [`P3 Org ${ts}`, `P3ORG-${ts}`]
    );
    orgId = orgRes.rows[0].id;
    await pool.query(
      `INSERT INTO organization_members (organization_id, user_id, member_role) VALUES ($1, $2, 'farmer'), ($1, $3, 'field_officer'), ($1, $4, 'expert')`,
      [orgId, regFarmer.body.data.user.id, officerId, expertId]
    );

    const farmRes = await request(app)
      .post('/api/v1/farms')
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ name: 'P3 Org Farm', organizationId: orgId });
    farmId = farmRes.body.data.id;

    const palmRes = await request(app)
      .post(`/api/v1/farms/${farmId}/palms`)
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ palmTag: 'P3-PALM-1', variety: 'West Coast Tall' });
    palmId = palmRes.body.data.id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('Screening rules engine is deterministic and never confirms disease', () => {
    const res = evaluateObservationRules({
      symptoms: ['yellowing_leaves', 'leaflet_flaccidity', 'leaflet_necrosis'],
      hasPalmId: true,
      hasLocation: true,
      hasMedia: false,
      recentObservationCount: 1,
    });
    expect(res.priority).toBe('urgent_review');
    expect(res.ruleEngineVersion).toBe(RULE_ENGINE_VERSION);
    expect(res.contributingFactors).toContain('multiple_symptoms_reported');
    expect(res.missingInformation).toContain('no_photographs_attached');
    expect(res.reviewLabel).toBe('Requires expert review');
  });

  it('POST /api/v1/observations creates observation and supports idempotent retry', async () => {
    const idemKey = `obs-idem-${ts}`;
    const payload = {
      farmId,
      palmId,
      observationType: 'farmer_report',
      symptoms: ['yellowing_leaves', 'leaflet_flaccidity'],
      notes: 'Lower fronds drooping',
      location: { type: 'Point', coordinates: [76.9325, 10.5825] },
      idempotencyKey: idemKey,
      clientCreatedAt: new Date().toISOString(),
    };

    const first = await request(app)
      .post('/api/v1/observations')
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send(payload);
    expect(first.status).toBe(201);
    obsId = first.body.data.id;

    const retry = await request(app)
      .post('/api/v1/observations')
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send(payload);
    expect(retry.status).toBe(200);
    expect(retry.body.data.id).toBe(obsId);
  });

  it('Cross-tenant observation access is rejected with 403', async () => {
    const res = await request(app).get(`/api/v1/observations/${obsId}`).set('Cookie', otherFarmerCookie);
    expect(res.status).toBe(403);
  });

  it('Media upload-url validates MIME/size and confirms upload', async () => {
    const badMime = await request(app)
      .post(`/api/v1/observations/${obsId}/media/upload-url`)
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({
        mimeType: 'application/pdf',
        fileSizeBytes: 1024,
        idempotencyKey: `media-bad-${ts}`,
        clientCreatedAt: new Date().toISOString(),
      });
    expect(badMime.status).toBe(400);

    const goodUpload = await request(app)
      .post(`/api/v1/observations/${obsId}/media/upload-url`)
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
        idempotencyKey: `media-ok-${ts}`,
        clientCreatedAt: new Date().toISOString(),
      });
    expect(goodUpload.status).toBe(201);

    const confirm = await request(app)
      .post(`/api/v1/observations/${obsId}/media/confirm`)
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ mediaId: goodUpload.body.data.mediaId });
    expect(confirm.status).toBe(200);
    expect(confirm.body.data.upload_status).toBe('verified');
  });

  it('Case lifecycle, inspection, and expert-only confirmation work end-to-end', async () => {
    const caseRes = await request(app)
      .post('/api/v1/cases')
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ farmId, palmId, priority: 'high', initialObservationId: obsId });
    expect(caseRes.status).toBe(201);
    caseId = caseRes.body.data.id;

    // Duplicate active case for same palm -> 409
    const dupCase = await request(app)
      .post('/api/v1/cases')
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ farmId, palmId });
    expect(dupCase.status).toBe(409);

    // Move to under_review by officer
    const reviewRes = await request(app)
      .patch(`/api/v1/cases/${caseId}/status`)
      .set('Cookie', officerCookie)
      .set('Origin', ORIGIN)
      .send({ status: 'under_review', reason: 'Field officer assigned' });
    expect(reviewRes.status).toBe(200);

    // Officer cannot confirm case -> 403
    const officerConfirm = await request(app)
      .patch(`/api/v1/cases/${caseId}/status`)
      .set('Cookie', officerCookie)
      .set('Origin', ORIGIN)
      .send({ status: 'confirmed', reason: 'Trying to confirm' });
    expect(officerConfirm.status).toBe(403);

    // Officer records inspection
    const inspRes = await request(app)
      .post(`/api/v1/cases/${caseId}/inspections`)
      .set('Cookie', officerCookie)
      .set('Origin', ORIGIN)
      .send({
        findings: 'Confirmed frond flaccidity in field visit',
        inspectedAt: new Date().toISOString(),
        idempotencyKey: `insp-${ts}`,
        clientCreatedAt: new Date().toISOString(),
      });
    expect(inspRes.status).toBe(201);

    // Expert reviews dossier, records assessment, and confirms case
    const dossier = await request(app).get(`/api/v1/cases/${caseId}/review`).set('Cookie', expertCookie);
    expect(dossier.status).toBe(200);
    expect(dossier.body.data.screeningResults.length).toBeGreaterThanOrEqual(1);

    const assess = await request(app)
      .post(`/api/v1/cases/${caseId}/expert-assessments`)
      .set('Cookie', expertCookie)
      .set('Origin', ORIGIN)
      .send({
        assessmentNotes: 'Consistent with early root wilt symptoms',
        decisionReason: 'Field inspection and observation evidence reviewed',
      });
    expect(assess.status).toBe(201);

    const confirm = await request(app)
      .patch(`/api/v1/cases/${caseId}/status`)
      .set('Cookie', expertCookie)
      .set('Origin', ORIGIN)
      .send({ status: 'confirmed', reason: 'Expert verification completed' });
    expect(confirm.status).toBe(200);
    expect(confirm.body.data.status).toBe('confirmed');
    expect(confirm.body.data.confirmed_by).toBeTruthy();
  });

  it('Restricts observation editing to original reporter, expert, or org_admin', async () => {
    // Field officer who is an org member (not reporter, not expert/org_admin) cannot edit farmer observation
    const officerEdit = await request(app)
      .patch(`/api/v1/observations/${obsId}`)
      .set('Cookie', officerCookie)
      .set('Origin', ORIGIN)
      .send({ notes: 'Unauthorized officer edit' });
    expect(officerEdit.status).toBe(403);

    // Original reporter can edit
    const reporterEdit = await request(app)
      .patch(`/api/v1/observations/${obsId}`)
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ notes: 'Updated by original reporter' });
    expect(reporterEdit.status).toBe(200);
  });

  it('Validates officer membership and role in request-inspection, and blocks concurrent duplicate cases', async () => {
    // Create a second palm for concurrent case test
    const palm2Res = await request(app)
      .post(`/api/v1/farms/${farmId}/palms`)
      .set('Cookie', farmerCookie)
      .set('Origin', ORIGIN)
      .send({ palmTag: `P3-PALM-2-${ts}`, variety: 'West Coast Tall' });
    const palm2Id = palm2Res.body.data.id;

    // Concurrent duplicate case creation for same (farmId, palm2Id) -> one 201, one 409
    const [c1, c2] = await Promise.all([
      request(app).post('/api/v1/cases').set('Cookie', farmerCookie).set('Origin', ORIGIN).send({ farmId, palmId: palm2Id }),
      request(app).post('/api/v1/cases').set('Cookie', farmerCookie).set('Origin', ORIGIN).send({ farmId, palmId: palm2Id }),
    ]);
    const statuses = [c1.status, c2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const newCaseId = c1.status === 201 ? c1.body.data.id : c2.body.data.id;

    // Assigning a user who is not an org member / not an officer -> 400 or 403
    const regOutsider = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Outsider Officer',
      email: `outsider_${ts}@example.com`,
      password: 'StrongPassword123',
    });
    const outsiderId = regOutsider.body.data.user.id;
    await pool.query(`UPDATE users SET role = 'field_officer' WHERE id = $1`, [outsiderId]);

    const badAssign = await request(app)
      .post(`/api/v1/cases/${newCaseId}/request-inspection`)
      .set('Cookie', expertCookie)
      .set('Origin', ORIGIN)
      .send({ assignedOfficerId: outsiderId, reason: 'Cross-org officer test' });
    expect(badAssign.status).toBe(403);
  });

  it('Permits multiple concurrent active farm-level cases (palmId: null)', async () => {
    const [f1, f2] = await Promise.all([
      request(app).post('/api/v1/cases').set('Cookie', farmerCookie).set('Origin', ORIGIN).send({ farmId, suspectedCondition: 'Drainage issue' }),
      request(app).post('/api/v1/cases').set('Cookie', farmerCookie).set('Origin', ORIGIN).send({ farmId, suspectedCondition: 'Pest outbreak' }),
    ]);
    expect(f1.status).toBe(201);
    expect(f2.status).toBe(201);
  });
});
