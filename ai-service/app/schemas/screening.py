from typing import List, Literal
from pydantic import BaseModel, Field


class ScreeningRequest(BaseModel):
    symptoms: List[str] = Field(default_factory=list)
    hasPalmId: bool = False
    hasLocation: bool = False
    hasMedia: bool = False
    recentObservationCount: int = Field(default=1, ge=0)


class ScreeningResponse(BaseModel):
    screeningVersion: str
    priority: Literal["routine", "attention", "urgent_review"]
    contributingFactors: List[str]
    missingInformation: List[str]
    reasoning: str
    limitations: str
    requiresExpertReview: bool
    isDiagnosis: Literal[False] = False
    reviewLabel: str
