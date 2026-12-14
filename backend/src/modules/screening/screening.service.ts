import { PoolClient } from 'pg';
import { pool } from '../../database/pool';
import { recordAuditLog } from '../../utils/audit';
import { evaluateObservationRules } from './screening.rules';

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
  const evaluation = evaluateObservationRules(input);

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
