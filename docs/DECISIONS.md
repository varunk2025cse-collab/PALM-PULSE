# Architecture Decision Records (ADRs) — PALMPULSE

## ADR-001: Database Migration Tool (`dbmate`) & Backend Driver (`pg`)
- **Problem:** We need a reliable way to manage PostgreSQL + PostGIS schemas, spatial indexes, composite foreign keys, triggers, and audit-log immutability rules, while keeping TypeScript backend queries clean and safe.
- **Available Options:**
  1. Prisma ORM with custom SQL migrations.
  2. Drizzle ORM + Drizzle Kit.
  3. `dbmate` with version-controlled raw SQL migrations + Node.js `pg` package.
- **Selected Option:** **`dbmate` with version-controlled raw SQL migrations**, paired with the **Node.js `pg` package** for backend database connectivity.
- **Why It Was Selected:**
  - `dbmate` treats plain, reviewable SQL as the single source of truth—no ORM schema-diff tool will silently drop or weaken PostGIS types, GiST indexes, composite FKs, or triggers.
  - `pg` gives direct, transparent, parameterized SQL execution with connection pooling and zero ORM abstraction surprises.
- **Trade-offs:** Slightly more boilerplate for writing SQL queries and TypeScript row interfaces manually, compared to an ORM.
- **Security Impact:** Positive—parameterized queries with `pg` prevent SQL injection, and explicit SQL migrations make security constraints (like audit-log immutability) easy to review.
- **Performance Impact:** Positive—no ORM query-generation overhead; full control over PostGIS spatial queries and indexes.
- **Future Upgrade Path:** If typed query building becomes valuable later, `Kysely` can be layered on top of `pg` without changing `dbmate` or the SQL schema.
