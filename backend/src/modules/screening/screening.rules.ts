export const RULE_ENGINE_VERSION = 'rules-v1.0.0';

export type ScreeningPriority = 'routine' | 'attention' | 'urgent_review';

export interface ScreeningEvaluation {
  priority: ScreeningPriority;
  ruleEngineVersion: string;
  contributingFactors: string[];
  missingInformation: string[];
  reviewLabel: string;
}

export function evaluateObservationRules(input: {
  symptoms: string[];
  hasPalmId: boolean;
  hasLocation: boolean;
  hasMedia: boolean;
  recentObservationCount: number;
}): ScreeningEvaluation {
  const contributingFactors: string[] = [];
  const missingInformation: string[] = [];

  if (!input.hasPalmId) missingInformation.push('palm_id_not_specified');
  if (!input.hasLocation) missingInformation.push('gps_location_missing');
  if (!input.hasMedia) missingInformation.push('no_photographs_attached');
  if (input.symptoms.length === 0 || input.symptoms.includes('unknown')) {
    missingInformation.push('symptoms_unclear_or_unspecified');
  }

  let priority: ScreeningPriority = 'routine';

  if (input.symptoms.length >= 3) {
    priority = 'urgent_review';
    contributingFactors.push('multiple_symptoms_reported');
  } else if (input.symptoms.length >= 1 && !input.symptoms.includes('unknown')) {
    priority = 'attention';
    contributingFactors.push('specific_symptom_reported');
  }

  if (input.recentObservationCount >= 2) {
    priority = 'urgent_review';
    contributingFactors.push('repeated_observations_on_target');
  }

  const reviewLabel =
    priority === 'routine' ? 'Routine monitoring' : 'Requires expert review';

  return {
    priority,
    ruleEngineVersion: RULE_ENGINE_VERSION,
    contributingFactors,
    missingInformation,
    reviewLabel,
  };
}
