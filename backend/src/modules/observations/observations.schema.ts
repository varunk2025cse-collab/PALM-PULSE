import { z } from 'zod';

const pointSchema = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
});

export const SYMPTOM_CATEGORIES = [
  'yellowing_leaves',
  'leaflet_flaccidity',
  'leaflet_necrosis',
  'reduced_crown',
  'unusual_nut_production',
  'other',
  'unknown',
] as const;

export const createObservationSchema = z.object({
  farmId: z.string().uuid(),
  palmId: z.string().uuid().nullable().optional(),
  observationType: z
    .enum(['routine_inspection', 'farmer_report', 'field_officer_inspection', 'followup_observation'])
    .default('farmer_report'),
  symptoms: z.array(z.enum(SYMPTOM_CATEGORIES)).default([]),
  notes: z.string().trim().max(2000).optional(),
  location: pointSchema.optional(),
  observedAt: z.string().datetime().optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
  clientCreatedAt: z.string().datetime(),
});

export const updateObservationSchema = z
  .object({
    symptoms: z.array(z.enum(SYMPTOM_CATEGORIES)).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const listObservationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  farmId: z.string().uuid().optional(),
  palmId: z.string().uuid().optional(),
  observationType: z
    .enum(['routine_inspection', 'farmer_report', 'field_officer_inspection', 'followup_observation'])
    .optional(),
});
