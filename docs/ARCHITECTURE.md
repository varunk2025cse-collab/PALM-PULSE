# System Architecture — PALMPULSE

## 1. High-Level Architecture
PALMPULSE uses a **modular monolith** backend, an **offline-first PWA** frontend, a **PostgreSQL + PostGIS** spatial database, and a **Python + FastAPI** AI service.

```mermaid
flowchart LR
    User["Farmer / Field Officer / Expert / Org Admin"] --> PWA["React + TypeScript PWA (Offline-First, IndexedDB/Dexie)"]
    PWA -->|HTTPS + REST API| API["Node.js + Express + TypeScript (Modular Monolith)"]
    API -->|pg pool| DB[("PostgreSQL + PostGIS (SRID 4326)")]
    API -->|Signed URLs| S3["Amazon S3 (Private Media)"]
    API -->|Jobs| Redis["Redis + BullMQ"]
    API -->|Screening / ML| AI["Python + FastAPI AI Service"]
```

## 2. Component Responsibilities
- **Frontend (`frontend/`):** React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Leaflet, Workbox, IndexedDB/Dexie. Handles offline capture, idempotent sync, and multilingual (Tamil/English) mobile-first UX.
- **Backend (`backend/`):** Node.js, Express, TypeScript using `pg` for parameterized SQL queries. Owns authentication, RBAC, organization isolation, business logic, and case lifecycle enforcement.
- **Database (`database/`):** PostgreSQL + PostGIS managed via `dbmate` raw SQL migrations. Stores 15 core tables with UUID primary keys, `TIMESTAMPTZ` (UTC), SRID 4326 spatial data, and immutable audit logs.
- **AI Service (`ai-service/`):** Python + FastAPI. Starts with explainable rules-based screening and prioritization. Never auto-confirms a disease.

## 3. Data Integrity & Consistency Rules
1. **Organization & Farm Consistency on Cases:** A `case` must not reference an `organization_id` that does not manage the associated `farm_id`. Enforced at the database level via composite foreign keys or a `BEFORE INSERT OR UPDATE` trigger validating `cases.organization_id` against `farms.organization_id`.
2. **Observation & Case Consistency:** If an `observation` is linked to a `case`, the observation's `farm_id` must match the case's `farm_id`, and if `palm_id` is specified, it must belong to that same `farm_id`.
3. **Explicit Case Lifecycle:** Statuses (`suspected`, `under_review`, `confirmed`, `closed`, `ruled_out`) follow strict transition rules. Only authorized experts can transition a case to `confirmed`, with a timestamp, verification record, and audit log.
4. **Offline Synchronization:** Uses device-generated UUIDs, `idempotency_keys`, client/server timestamps, and conflict detection. Never discards local records until server persistence is confirmed. Planned tests cover simultaneous duplicate requests, retry after lost server response, and conflicting edits.
