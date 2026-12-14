# Geographic Intelligence — PALMPULSE

## 1. Spatial Queries & PostGIS Functions
- **Bounding Box (`GET /api/v1/geospatial/cases`, `/farms`, `/palms`):** Uses `ST_MakeEnvelope(west, south, east, north, 4326)` + `ST_Intersects` backed by GiST spatial indexes.
- **Radius Search (`GET /api/v1/geospatial/nearby-cases`):** Uses `ST_DWithin` and `ST_Distance` on `geography(Point, 4326)` (accurate spheroidal meters).
- **Status Separation (`GET /api/v1/geospatial/summary`):** Separates `suspected_count`, `under_review_count`, `confirmed_count`, `ruled_out_count`, and `closed_count`.

## 2. Scientific & Privacy Limitations
- **Proximity ≠ Transmission:** A geographic concentration of `suspected` cases is an operational signal for field inspection, **not** proof of disease transmission or a confirmed outbreak.
- **Privacy:** GeoJSON properties exclude farmer `email`, `phone`, `full_name`, and private S3 keys. Independent farms (`organization_id IS NULL`) remain visible only to their owner.
