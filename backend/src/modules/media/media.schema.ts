import { z } from 'zod';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ALLOWED_AUDIO_MIME_TYPES = ['audio/webm', 'audio/ogg', 'audio/mpeg'] as const;
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

export const requestUploadUrlSchema = z.object({
  mediaType: z.enum(['image', 'audio']).default('image'),
  mimeType: z.enum([...ALLOWED_IMAGE_MIME_TYPES, ...ALLOWED_AUDIO_MIME_TYPES]),
  fileSizeBytes: z.number().int().positive().max(MAX_MEDIA_BYTES, 'File exceeds 10 MB limit'),
  idempotencyKey: z.string().trim().min(8).max(128),
  clientCreatedAt: z.string().datetime(),
});

export const confirmUploadSchema = z.object({
  mediaId: z.string().uuid(),
});
