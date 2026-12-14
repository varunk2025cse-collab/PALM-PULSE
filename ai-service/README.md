# PALMPULSE AI Screening Service

Python + FastAPI service for transparent, deterministic rules-based coconut palm screening.

> **Safety Notice:** This service computes **inspection priority** (`routine`, `attention`, `urgent_review`). It never diagnoses diseases (`isDiagnosis` is always `false`) and never prescribes pesticides or treatments.

## Local Setup
```powershell
cd d:\palmPulse\ai-service
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## Run Tests
```powershell
python -m pytest app/tests
```
