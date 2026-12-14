import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { confirmUpload, listMedia, requestUploadUrl } from './media.controller';

export const observationMediaRouter = Router({ mergeParams: true });
observationMediaRouter.use(requireAuthenticatedUser);
observationMediaRouter.post('/upload-url', requestUploadUrl);
observationMediaRouter.post('/confirm', confirmUpload);
observationMediaRouter.get('/', listMedia);
