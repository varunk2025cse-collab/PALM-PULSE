import { z } from 'zod';

const pointSchema = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([
    z.number().min(-180).max(180),
    z.number().min(-90).max(90),
  ]),
});

export const createPalmSchema = z.object({
  palmTag: z.string().trim().min(1).max(80),
  variety: z.string().trim().max(100).optional(),
  plantedYear: z.number().int().min(1900).max(2100).optional(),
  location: pointSchema.optional(),
  healthStatus: z.enum(['healthy', 'suspected', 'affected', 'removed']).default('healthy'),
});

export const updatePalmSchema = z
  .object({
    palmTag: z.string().trim().min(1).max(80).optional(),
    variety: z.string().trim().max(100).optional(),
    plantedYear: z.number().int().min(1900).max(2100).optional(),
    location: pointSchema.optional(),
    healthStatus: z.enum(['healthy', 'suspected', 'affected', 'removed']).optional(),
  })
  .strict();

export const listPalmsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
