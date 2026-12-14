import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { csrfProtection } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import { requestLogger } from './middleware/requestLogger';
import { authRouter } from './modules/auth/auth.routes';
import { casesRouter } from './modules/cases/cases.routes';
import { expertReviewsRouter } from './modules/expert-reviews/expertReviews.routes';
import { farmsRouter } from './modules/farms/farms.routes';
import { geospatialRouter } from './modules/geospatial/geospatial.routes';
import { healthRouter } from './modules/health/health.routes';
import { caseInspectionsRouter, inspectionsRouter } from './modules/inspections/inspections.routes';
import { observationMediaRouter } from './modules/media/media.routes';
import {
  farmObservationsRouter,
  observationsRouter,
  palmObservationsRouter,
} from './modules/observations/observations.routes';
import { organizationsRouter } from './modules/organizations/organizations.routes';
import { farmPalmsRouter, palmsRouter } from './modules/palms/palms.routes';
import { usersRouter } from './modules/users/users.routes';

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser(env.COOKIE_SECRET));
app.use(csrfProtection);
app.use(requestLogger);

// API v1 routes
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/organizations', organizationsRouter);
app.use('/api/v1/farms', farmsRouter);
app.use('/api/v1/farms/:farmId/palms', farmPalmsRouter);
app.use('/api/v1/farms/:farmId/observations', farmObservationsRouter);
app.use('/api/v1/palms', palmsRouter);
app.use('/api/v1/palms/:palmId/observations', palmObservationsRouter);
app.use('/api/v1/observations', observationsRouter);
app.use('/api/v1/observations/:observationId/media', observationMediaRouter);
app.use('/api/v1/cases', casesRouter);
app.use('/api/v1/cases/:caseId/inspections', caseInspectionsRouter);
app.use('/api/v1/cases/:caseId', expertReviewsRouter);
app.use('/api/v1/inspections', inspectionsRouter);
app.use('/api/v1/geospatial', geospatialRouter);

app.use(notFoundHandler);
app.use(errorHandler);
