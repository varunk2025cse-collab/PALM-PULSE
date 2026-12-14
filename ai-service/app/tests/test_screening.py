from fastapi.testclient import TestClient
from app.main import app
from app.screening.rules import RULE_ENGINE_VERSION

client = TestClient(app)


def test_health_endpoints():
    r1 = client.get("/health")
    assert r1.status_code == 200
    assert r1.json()["version"] == RULE_ENGINE_VERSION

    r2 = client.get("/api/v1/screening/health")
    assert r2.status_code == 200
    assert r2.json()["status"] == "ready"


def test_empty_observation_is_routine_and_not_diagnosis():
    res = client.post("/api/v1/screening/evaluate", json={"symptoms": []})
    assert res.status_code == 200
    data = res.json()
    assert data["priority"] == "routine"
    assert data["isDiagnosis"] is False
    assert "symptoms_unclear_or_unspecified" in data["missingInformation"]


def test_multiple_symptoms_is_urgent_review_deterministic():
    payload = {
        "symptoms": ["yellowing_leaves", "leaflet_flaccidity", "leaflet_necrosis"],
        "hasPalmId": True,
        "hasLocation": True,
        "hasMedia": False,
        "recentObservationCount": 1,
    }
    r1 = client.post("/api/v1/screening/evaluate", json=payload).json()
    r2 = client.post("/api/v1/screening/evaluate", json=payload).json()
    assert r1 == r2
    assert r1["priority"] == "urgent_review"
    assert r1["requiresExpertReview"] is True
    assert r1["isDiagnosis"] is False
    assert "multiple_symptoms_reported" in r1["contributingFactors"]


def test_invalid_input_returns_422():
    res = client.post("/api/v1/screening/evaluate", json={"recentObservationCount": -1})
    assert res.status_code == 422
