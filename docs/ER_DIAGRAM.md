# Entity-Relationship Diagram — PALMPULSE

This diagram models the **15 core tables** of PALMPULSE.

```mermaid
erDiagram
    users ||--o{ organization_members : "belongs to"
    organizations ||--o{ organization_members : "has"
    users ||--o{ farms : "owns"
    organizations ||--o{ farms : "manages (optional)"
    farms ||--o{ palms : "contains"
    farms ||--o{ observations : "has"
    palms ||--o{ observations : "subject of (optional)"
    cases ||--o{ observations : "collects (optional)"
    observations ||--o{ observation_media : "has"
    farms ||--o{ cases : "has"
    palms ||--o{ cases : "targets (optional)"
    organizations ||--o{ cases : "manages (optional)"
    cases ||--o{ inspections : "undergoes"
    users ||--o{ inspections : "inspects (inspector)"
    users ||--o{ cases : "confirms (confirmer)"
    cases ||--o{ diagnostic_samples : "yields"
    diagnostic_samples ||--o{ diagnostic_results : "produces"
    users ||--o{ diagnostic_results : "verifies (verifier)"
    cases ||--o{ management_plans : "has versions"
    users ||--o{ management_plans : "approves (approver)"
    management_plans ||--o{ followups : "tracked by"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"
```

## Key Integrity Relationships
- **Composite FK (`observations` → `palms`):** `(palm_id, farm_id)` references `palms(id, farm_id)` so an observation's palm must belong to the observation's farm.
- **Composite FK (`cases` → `palms`):** `(palm_id, farm_id)` references `palms(id, farm_id)` so a case's palm must belong to the case's farm.
- **Composite FK (`observations` → `cases`):** `(case_id, farm_id)` references `cases(id, farm_id)` so an observation linked to a case must belong to the same farm.
- **Composite FK (`followups` → `management_plans`):** `(management_plan_id, case_id)` references `management_plans(id, case_id)` so a follow-up's plan belongs to the same case.
- **Organization–Farm Consistency on `cases`:** Enforced via trigger so `cases.organization_id` (when non-null) must match `farms.organization_id`.
