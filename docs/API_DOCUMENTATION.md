# API Documentation — PALMPULSE (v1)

Base URL: `http://localhost:3000/api/v1`

## Authentication
Uses `HttpOnly`, `SameSite=Lax` cookie (`palmpulse_token`) or `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Returns service status, PostgreSQL connectivity, and PostGIS version |
| `POST` | `/auth/register` | Public | Registers a new `farmer` account (rate-limited) |
| `POST` | `/auth/login` | Public | Authenticates user and sets `HttpOnly` session cookie |
| `POST` | `/auth/logout` | Required | Revokes active session token and clears cookie |
| `GET` | `/auth/me` | Required | Returns current authenticated user |
| `GET` | `/users/me` | Required | Returns current user profile |
| `PATCH` | `/users/me` | Required | Updates `fullName` / `preferredLanguage` |
| `POST` | `/organizations` | `org_admin` / `system_admin` | Creates an organization and assigns creator as `org_admin` |
| `GET` | `/organizations` | Required | Lists organizations the user belongs to |
| `GET` | `/organizations/:organizationId` | Member | Gets organization details |
| `GET` | `/organizations/:organizationId/members` | Member | Lists organization members |
| `POST` | `/farms` | Required | Creates an independent or org-managed farm (GeoJSON `[lon, lat]`) |
| `GET` | `/farms` | Required | Lists accessible farms (paginated) |
| `GET` | `/farms/:farmId` | Owner / Org Member | Gets farm details |
| `PATCH` | `/farms/:farmId` | Owner / Org Member | Updates farm details |
| `POST` | `/farms/:farmId/palms` | Farm Access | Registers a palm on a farm |
| `GET` | `/farms/:farmId/palms` | Farm Access | Lists palms on a farm (paginated) |
| `GET` | `/palms/:palmId` | Farm Access | Gets palm details |
| `PATCH` | `/palms/:palmId` | Farm Access | Updates palm details |
| `POST` | `/observations` | Farm Access | Records an idempotent farm/palm observation |
| `GET` | `/observations` | Required | Lists accessible observations (paginated, filterable) |
| `GET` | `/observations/:observationId` | Farm Access | Gets observation details |
| `PATCH` | `/observations/:observationId` | Farm Access | Updates observation symptoms/notes |
| `GET` | `/farms/:farmId/observations` | Farm Access | Lists observations for a farm |
| `GET` | `/palms/:palmId/observations` | Farm Access | Lists observations for a palm |
| `POST` | `/observations/:observationId/media/upload-url` | Farm Access | Generates private upload URL (local dev adapter / S3) |
| `POST` | `/observations/:observationId/media/confirm` | Farm Access | Marks uploaded media as `verified` |
| `GET` | `/observations/:observationId/media` | Farm Access | Lists observation media with signed download URLs |
| `POST` | `/cases` | Farm Access | Creates a `suspected` case (runs rules-based screening) |
| `GET` | `/cases` | Required | Lists accessible cases (paginated) |
| `GET` | `/cases/:caseId` | Farm Access | Gets case details |
| `PATCH` | `/cases/:caseId/status` | Role-Checked | Transitions case status with actor & reason |
| `POST` | `/cases/:caseId/observations` | Farm Access | Links an observation to a case |
| `POST` | `/cases/:caseId/inspections` | Officer / Expert | Records idempotent field inspection |
| `GET` | `/cases/:caseId/inspections` | Farm Access | Lists inspections for a case |
| `GET` | `/inspections/:inspectionId` | Farm Access | Gets inspection details |
| `GET` | `/cases/:caseId/review` | `expert` / `system_admin` | Retrieves full expert review dossier |
| `POST` | `/cases/:caseId/expert-assessments` | `expert` / `system_admin` | Records expert assessment & decision reason |
| `POST` | `/cases/:caseId/request-inspection` | `expert` / `org_admin` | Assigns field officer & moves case to `under_review` |
