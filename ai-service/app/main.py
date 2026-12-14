import os
from fastapi import FastAPI, Header, HTTPException
from app.schemas.screening import ScreeningRequest, ScreeningResponse
from app.screening.rules import RULE_ENGINE_VERSION, evaluate_observation_rules

app = FastAPI(title="PALMPULSE AI Screening Service", version=RULE_ENGINE_VERSION)

INTERNAL_TOKEN = os.getenv("INTERNAL_SERVICE_TOKEN", "")


@app.get("/health")
def health():
    return {"status": "ok", "service": "palmpulse-ai-service", "version": RULE_ENGINE_VERSION}


@app.get("/api/v1/screening/health")
def screening_health():
    return {"status": "ready", "ruleEngineVersion": RULE_ENGINE_VERSION}


@app.post("/api/v1/screening/evaluate", response_model=ScreeningResponse)
def evaluate_screening(
    payload: ScreeningRequest,
    x_internal_service_token: str | None = Header(default=None),
):
    if INTERNAL_TOKEN and x_internal_service_token != INTERNAL_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid internal service token")
    return evaluate_observation_rules(payload)
