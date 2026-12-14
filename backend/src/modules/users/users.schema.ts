import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150).optional(),
    preferredLanguage: z.enum(['en', 'ta']).optional(),
  })
  .strict();
