import { Router } from 'express';
import { requireRole } from '../../middleware/authorize';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import { getCaseReview, requestInspection, submitExpertAssessment } from './expertReviews.controller';

export const expertReviewsRouter = Router({ mergeParams: true });
expertReviewsRouter.use(requireAuthenticatedUser);

expertReviewsRouter.get('/review', requireRole('expert', 'system_admin'), getCaseReview);
expertReviewsRouter.post('/expert-assessments', requireRole('expert', 'system_admin'), submitExpertAssessment);
expertReviewsRouter.post('/request-inspection', requireRole('expert', 'org_admin', 'system_admin'), requestInspection);
