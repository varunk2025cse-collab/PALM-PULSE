import { z } from 'zod';

const pointSchema = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([
    z.number().min(-180).max(180), // longitude first
    z.number().min(-90).max(90),   // latitude second
  ]),
});

export const createFarmSchema = z.object({
  name: z.string().trim().min(2).max(200),
  organizationId: z.string().uuid().nullable().optional(),
  village: z.string().trim().max(150).optional(),
  district: z.string().trim().max(150).default('Coimbatore'),
  location: pointSchema.optional(),
  areaHectares: z.number().positive().optional(),
});

export const updateFarmSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    village: z.string().trim().max(150).optional(),
    district: z.string().trim().max(150).optional(),
    location: pointSchema.optional(),
    areaHectares: z.number().positive().optional(),
  })
  .strict();

export const listFarmsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
