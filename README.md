# PALMPULSE

**Coconut Palm Health Intelligence & Field Response Network**

PALMPULSE is an agricultural technology, crop-health surveillance, field-response coordination, and geospatial decision-support platform starting in the **Pollachi–Coimbatore region, Tamil Nadu, India**.

It connects coconut farmers, field officers, agricultural experts, diagnostic laboratories, and agricultural organizations to improve the reporting, screening, investigation, and follow-up of coconut palm health problems.

## Current Phase

**Phase 1 — Architecture & Foundation**
- Milestone 1: Repository & Documentation Foundation (Completed)
- Milestone 2: ER Diagram & Database Design (Next)
- Milestone 3: SQL Migration (`001_initial_schema.sql`)
- Milestone 4: Local Database Verification

## Repository Structure

```text
PALMPULSE/
├── docs/               # Architecture, security, database design, and ADRs
├── database/           # dbmate SQL migrations, seeds, and database tests
├── backend/            # Node.js + Express + TypeScript modular monolith (future)
├── frontend/           # React + TypeScript PWA (future)
├── ai-service/         # Python + FastAPI rules & ML service (future)
├── .env.example        # Environment variable template
├── .gitignore          # Git ignore rules
└── README.md           # Project overview
```

## Documentation

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security & Access Control](docs/SECURITY.md)
- [Architecture Decision Records (ADRs)](docs/DECISIONS.md)
