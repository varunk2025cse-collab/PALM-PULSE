import { z } from 'zod';

export const bboxQuerySchema = z
  .object({
    west: z.coerce.number().min(-180).max(180).optional(),
    south: z.coerce.number().min(-90).max(90).optional(),
    east: z.coerce.number().min(-180).max(180).optional(),
    north: z.coerce.number().min(-90).max(90).optional(),
    status: z.enum(['suspected', 'under_review', 'confirmed', 'ruled_out', 'closed']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    organizationId: z.string().uuid().optional(),
    farmId: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  })
  .refine(
    (d) => {
      const hasAny = d.west !== undefined || d.south !== undefined || d.east !== undefined || d.north !== undefined;
      if (!hasAny) return true;
      return (
        d.west !== undefined &&
        d.south !== undefined &&
        d.east !== undefined &&
        d.north !== undefined &&
        d.south <= d.north &&
        d.west <= d.east
      );
    },
    { message: 'Invalid bounding box: west, south, east, north required with south <= north and west <= east' }
  );

export const nearbyCasesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().positive().max(100).default(10),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
