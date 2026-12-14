import { Router } from 'express';
import { requireAuthenticatedUser } from '../auth/auth.middleware';
import {
  getCaseGeoDetails,
  getCasesGeo,
  getConcentrations,
  getFarmsGeo,
  getGeographicSummary,
  getNearbyCases,
  getPalmsGeo,
} from './geospatial.controller';

export const geospatialRouter = Router();
geospatialRouter.use(requireAuthenticatedUser);

geospatialRouter.get('/farms', getFarmsGeo);
geospatialRouter.get('/palms', getPalmsGeo);
geospatialRouter.get('/cases', getCasesGeo);
geospatialRouter.get('/summary', getGeographicSummary);
geospatialRouter.get('/concentrations', getConcentrations);
geospatialRouter.get('/nearby-cases', getNearbyCases);
geospatialRouter.get('/cases/:caseId', getCaseGeoDetails);
