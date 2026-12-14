# Database Foundation — PALMPULSE

Managed with **dbmate** using version-controlled raw SQL migrations.

## Structure
- `migrations/` — Versioned SQL migrations (to be created in Milestone 3).
- `seeds/` — Representative development seed data (to be created in Milestone 4).
- `tests/` — Constraint, tenant-isolation, idempotency, and PostGIS spatial tests (to be created in Milestone 4).

## Commands (for Milestone 4)
```bash
dbmate up        # Apply pending migrations
dbmate status    # Check migration status
dbmate rollback  # Roll back the last migration
```
