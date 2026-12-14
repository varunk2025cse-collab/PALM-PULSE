import { z } from 'zod';

const pointSchema = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
});

export const createInspectionSchema = z.object({
  checklist: z.record(z.unknown()).default({}),
  findings: z.string().trim().min(2).max(3000),
  location: pointSchema.optional(),
  inspectedAt: z.string().datetime(),
  idempotencyKey: z.string().trim().min(8).max(128),
  clientCreatedAt: z.string().datetime(),
});
