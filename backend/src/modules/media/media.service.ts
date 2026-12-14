import crypto from 'crypto';
import { pool } from '../../database/pool';
import { verifyFarmAccess } from '../../middleware/authorize';
import { ApiError } from '../../utils/ApiError';
import { recordAuditLog } from '../../utils/audit';
import { UserRole } from '../auth/auth.types';
import { findObservationById } from '../observations/observations.repository';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
};

export async function requestMediaUploadService(
  observationId: string,
  userId: string,
  userRole: UserRole,
  input: {
    mediaType: 'image' | 'audio';
    mimeType: string;
    fileSizeBytes: number;
    idempotencyKey: string;
    clientCreatedAt: string;
  }
) {
  const obs = await findObservationById(observationId);
  if (!obs) throw new ApiError(404, 'NOT_FOUND', 'Observation not found');
  await verifyFarmAccess(obs.farm_id, userId, userRole);

  const ext = MIME_TO_EXT[input.mimeType] ?? 'bin';
  const s3Key = `observations/${observationId}/${crypto.randomUUID()}.${ext}`;

  const res = await pool.query(
    `INSERT INTO observation_media (
       observation_id, media_type, s3_key, mime_type, file_size_bytes,
       idempotency_key, client_created_at, upload_status, uploaded_by_user_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id, observation_id, media_type, s3_key, mime_type, file_size_bytes, upload_status, created_at`,
    [
      observationId,
      input.mediaType,
      s3Key,
      input.mimeType,
      input.fileSizeBytes,
      input.idempotencyKey,
      input.clientCreatedAt,
      userId,
    ]
  );

  const media =
    res.rows[0] ??
    (
      await pool.query(
        `SELECT id, observation_id, media_type, s3_key, mime_type, file_size_bytes, upload_status, created_at
         FROM observation_media WHERE idempotency_key = $1 LIMIT 1`,
        [input.idempotencyKey]
      )
    ).rows[0];

  // Local development adapter (production uses S3 getSignedUrl with PutObjectCommand)
  const uploadUrl = `https://local-s3-adapter.invalid/upload/${media.s3_key}?expiresIn=300`;

  return {
    mediaId: media.id,
    uploadUrl,
    storageProvider: 'local_dev_adapter',
    expiresInSeconds: 300,
    uploadStatus: media.upload_status,
  };
}

export async function confirmMediaUploadService(
  observationId: string,
  mediaId: string,
  userId: string,
  userRole: UserRole
) {
  const obs = await findObservationById(observationId);
  if (!obs) throw new ApiError(404, 'NOT_FOUND', 'Observation not found');
  await verifyFarmAccess(obs.farm_id, userId, userRole);

  const res = await pool.query(
    `UPDATE observation_media
     SET upload_status = 'verified'
     WHERE id = $1 AND observation_id = $2
     RETURNING id, observation_id, media_type, mime_type, file_size_bytes, upload_status, created_at`,
    [mediaId, observationId]
  );

  if (!res.rows[0]) {
    throw new ApiError(404, 'NOT_FOUND', 'Media record not found for this observation');
  }

  await recordAuditLog({
    actorUserId: userId,
    action: 'media_uploaded',
    entityType: 'observation_media',
    entityId: mediaId,
    details: { observationId },
  });

  return res.rows[0];
}

export async function listObservationMediaService(observationId: string, userId: string, userRole: UserRole) {
  const obs = await findObservationById(observationId);
  if (!obs) throw new ApiError(404, 'NOT_FOUND', 'Observation not found');
  await verifyFarmAccess(obs.farm_id, userId, userRole);

  const res = await pool.query(
    `SELECT id, observation_id, media_type, s3_key, mime_type, file_size_bytes, upload_status, created_at
     FROM observation_media
     WHERE observation_id = $1
     ORDER BY created_at DESC`,
    [observationId]
  );

  return res.rows.map((row) => ({
    id: row.id,
    mediaType: row.media_type,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    uploadStatus: row.upload_status,
    downloadUrl: `https://local-s3-adapter.invalid/download/${row.s3_key}?expiresIn=300`,
    createdAt: row.created_at,
  }));
}
