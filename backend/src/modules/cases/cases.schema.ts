import { z } from 'zod';

export const createCaseSchema = z.object({
  farmId: z.string().uuid(),
  palmId: z.string().uuid().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  suspectedCondition: z.string().trim().max(150).optional(),
  initialObservationId: z.string().uuid().optional(),
});

export const updateCaseStatusSchema = z.object({
  status: z.enum(['under_review', 'confirmed', 'ruled_out', 'closed']),
  reason: z.string().trim().min(3, 'Reason is required for status transitions').max(1000),
  confirmationNotes: z.string().trim().max(2000).optional(),
});

export const linkObservationSchema = z.object({
  observationId: z.string().uuid(),
});

export const listCasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['suspected', 'under_review', 'confirmed', 'closed', 'ruled_out']).optional(),
});
