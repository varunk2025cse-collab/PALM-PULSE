# Future ML Readiness — PALMPULSE

## 1. Core Principle
PALMPULSE **does not** train or deploy unvalidated ML models. Machine learning will only be introduced after collecting sufficient **expert-verified** field observations and laboratory-confirmed outcomes.

## 2. Dataset & Provenance Requirements
Every future training sample must record:
- Observation source (`farmer_report`, `field_officer_inspection`)
- Collection date (`observed_at`)
- Privacy-safe geographic context (district/block level, never raw farmer PII)
- Structured symptoms & media references
- Diagnostic evidence (`diagnostic_results`) and `expert_assessments` verification status
- Consent and data-use permissions

## 3. Data Leakage Prevention
- **Group-aware splitting:** Train/validation/test splits must group by `farm_id` (and `palm_id`) so observations from the same farm never appear in both training and test sets.

## 4. Evaluation Metrics
Models will be evaluated on:
- Sensitivity (Recall), Specificity, Precision, F1-score
- Probability calibration (Brier score / reliability curves)
- Subgroup performance across geographic regions and collection roles

> **Safety Rule:** No ML model may ever automatically confirm a disease or prescribe treatments.
