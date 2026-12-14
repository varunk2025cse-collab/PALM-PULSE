import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(200),
  code: z.string().trim().min(2).max(50).toUpperCase(),
  region: z.string().trim().max(150).optional(),
});
