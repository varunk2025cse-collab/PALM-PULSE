from app.schemas.screening import ScreeningRequest, ScreeningResponse

RULE_ENGINE_VERSION = "rules-v1.0.0"


def evaluate_observation_rules(payload: ScreeningRequest) -> ScreeningResponse:
    contributing_factors: list[str] = []
    missing_information: list[str] = []

    if not payload.hasPalmId:
        missing_information.append("palm_id_not_specified")
    if not payload.hasLocation:
        missing_information.append("gps_location_missing")
    if not payload.hasMedia:
        missing_information.append("no_photographs_attached")
    if len(payload.symptoms) == 0 or "unknown" in payload.symptoms:
        missing_information.append("symptoms_unclear_or_unspecified")

    priority = "routine"
    if len(payload.symptoms) >= 3:
        priority = "urgent_review"
        contributing_factors.append("multiple_symptoms_reported")
    elif len(payload.symptoms) >= 1 and "unknown" not in payload.symptoms:
        priority = "attention"
        contributing_factors.append("specific_symptom_reported")

    if payload.recentObservationCount >= 2:
        priority = "urgent_review"
        contributing_factors.append("repeated_observations_on_target")

    requires_expert_review = priority != "routine"
    review_label = "Routine monitoring" if priority == "routine" else "Requires expert review"

    reasoning = (
        f"Assigned priority '{priority}' based on {len(payload.symptoms)} reported symptom(s) "
        f"and {payload.recentObservationCount} recent observation(s)."
    )
    limitations = (
        "Provisional operational screening only. Cannot diagnose coconut root wilt or any other disease, "
        "and does not prescribe treatments."
    )

    return ScreeningResponse(
        screeningVersion=RULE_ENGINE_VERSION,
        priority=priority,  # type: ignore[arg-type]
        contributingFactors=contributing_factors,
        missingInformation=missing_information,
        reasoning=reasoning,
        limitations=limitations,
        requiresExpertReview=requires_expert_review,
        isDiagnosis=False,
        reviewLabel=review_label,
    )
