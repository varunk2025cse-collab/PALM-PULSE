import { z } from 'zod';

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
    email: z.string().trim().email('Invalid email').toLowerCase().optional(),
    phone: z.string().trim().min(7, 'Invalid phone').max(30).optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password too long'),
    preferredLanguage: z.enum(['en', 'ta']).default('ta'),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Either email or phone is required',
    path: ['email'],
  });

export const loginSchema = z
  .object({
    email: z.string().trim().email().toLowerCase().optional(),
    phone: z.string().trim().min(7).max(30).optional(),
    password: z.string().min(1, 'Password is required'),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Either email or phone is required',
    path: ['email'],
  });
