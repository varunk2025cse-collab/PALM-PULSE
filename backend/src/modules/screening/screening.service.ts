import { PoolClient } from 'pg';
import { z } from 'zod';
import { pool } from '../../database/pool';
import { recordAuditLog } from '../../utils/audit';
import { logger } from '../../utils/logger';
import { evaluateObservationRules, ScreeningEvaluation } from './screening.rules';

const pythonScreeningResponseSchema = z.object({
  screeningVersion: z.string(),
  priority: z.enum(['routine', 'attention', 'urgent_review']),
  contributingFactors: z.array(z.string()),
  missingInformation: z.array(z.string()),
  reviewLabel: z.string(),
  isDiagnosis: z.literal(false),
});

async function evaluateViaPythonOrFallback(input: {
  symptoms: string[];
  hasPalmId: boolean;
  hasLocation: boolean;
  hasMedia: boolean;
  recentObservationCount: number;
}): Promise<ScreeningEvaluation> {
  const aiServiceUrl = process.env.AI_SERVICE_URL;
  if (!aiServiceUrl) {
    return evaluateObservationRules(input);
  }

  try {
    const res = await fetch(`${aiServiceUrl}/api/v1/screening/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.AI_INTERNAL_TOKEN ? { 'X-Internal-Service-Token': process.env.AI_INTERNAL_TOKEN } : {}),
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      throw new Error(`AI service returned ${res.status}`);
    }

    const parsed = pythonScreeningResponseSchema.parse(await res.json());
    return {
      priority: parsed.priority,
      ruleEngineVersion: parsed.screeningVersion,
      contributingFactors: parsed.contributingFactors,
      missingInformation: parsed.missingInformation,
      reviewLabel: parsed.reviewLabel,
    };
  } catch (err) {
    logger.warn(
      { err: err instanceof Error ? err.message : 'Unknown error' },
      'Python AI screening unavailable; falling back to parity-tested TypeScript rules'
    );
    return evaluateObservationRules(input);
  }
}

export async function runAndSaveScreening(
  input: {
    observationId: string;
    caseId?: string | null;
    symptoms: string[];
    hasPalmId: boolean;
    hasLocation: boolean;
    hasMedia: boolean;
    recentObservationCount: number;
    actorUserId: string;
  },
  client?: PoolClient
) {
  const exec = client ?? pool;
  const evaluation = await evaluateViaPythonOrFallback(input);

  const res = await exec.query(
    `INSERT INTO screening_results (
       observation_id, case_id, priority, rule_engine_version,
       contributing_factors, missing_information, review_label
     )
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
     RETURNING id, observation_id, case_id, priority, rule_engine_version,
               contributing_factors, missing_information, review_label, generated_at`,
    [
      input.observationId,
      input.caseId ?? null,
      evaluation.priority,
      evaluation.ruleEngineVersion,
      JSON.stringify(evaluation.contributingFactors),
      JSON.stringify(evaluation.missingInformation),
      evaluation.reviewLabel,
    ]
  );

  await recordAuditLog(
    {
      actorUserId: input.actorUserId,
      action: 'screening_generated',
      entityType: 'screening_result',
      entityId: res.rows[0].id,
      details: {
        observationId: input.observationId,
        priority: evaluation.priority,
        ruleEngineVersion: evaluation.ruleEngineVersion,
      },
    },
    client
  );

  return res.rows[0];
}
