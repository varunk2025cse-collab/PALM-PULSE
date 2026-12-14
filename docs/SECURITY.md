# Security & Access Control — PALMPULSE

## 1. Foundational Security Controls
- **Authentication & Passwords:** Strong password hashing (bcrypt/Argon2), short-lived access tokens, secure refresh/cookie handling, and rate limiting.
- **Database Safety:** Parameterized queries via `pg` (no string interpolation), least-privilege database roles, and encrypted connections (HTTPS / TLS).
- **Private Media Storage:** Images and voice notes are stored in private Amazon S3 buckets and accessed only via time-limited signed URLs.
- **Sensitive Operational Data:** GPS coordinates and farm ownership details are treated as sensitive operational data; collect only what is necessary and never log secrets, tokens, or PII.

## 2. Organization Isolation & Independent Farms (`organization_id IS NULL`)
Foreign keys alone do not enforce authorization. Every API query must scope data by the authenticated user's role and permissions:
- **Organization-Managed Farms (`farms.organization_id IS NOT NULL`):** Accessible only to authorized members of that `organization_id` (via `organization_members`) and the farm's owner.
- **Independently Owned Farms (`farms.organization_id IS NULL`):** Owned directly by the farmer (`farms.owner_user_id`). By default, no organization or external user can view these farms.
- **Explicit Farmer-Granted Access (Future `farm_members` Model):** To collaborate with a field officer or expert without exposing private data to an entire organization, an independent farmer will be able to grant **explicit, scoped, time-bound or revocable access** via a future `farm_members` access-grant table (not part of the initial 15-table schema). Access can be revoked by the farmer at any time, and all grants/revocations are recorded in `audit_logs`.
- **Organization Membership Validation:** When assigning field officers, managing cases, or approving management plans for organization-managed farms, the application layer must verify active membership and role in `organization_members` for that `organization_id`. Database triggers alone do not provide complete tenant isolation.

## 3. Diagnostic Safety & Case Lifecycle Authorization
- **No Auto-Confirmation:** AI screening results and farmer observations can only create or inform `suspected` cases.
- **Accountable Confirmation:** Only an authorized agricultural expert (or verified diagnostic workflow) can transition a case to `confirmed` or `ruled_out`.
- **Immutable Audit Trail & Least-Privilege Roles:** `audit_logs` records all sensitive actions (login, role changes, farm access grants, case status transitions, confirmations). `actor_user_id` uses `ON DELETE RESTRICT`, so users with audit history are deactivated (`is_active = FALSE`) rather than deleted. A database trigger blocks `UPDATE` or `DELETE` on `audit_logs`, and the backend application role (no superuser or table ownership) is granted **only `SELECT` and `INSERT`** on `audit_logs`.
- **Server-Side Actor & Expert Authorization:** Case transition actors (`status_changed_by`) and management-plan approvers (`approved_by`) are derived from authenticated server-side identity, with expert/role authorization enforced by the backend.
