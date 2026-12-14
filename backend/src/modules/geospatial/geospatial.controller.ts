import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import { bboxQuerySchema, nearbyCasesQuerySchema } from './geospatial.schema';
import {
  getCaseGeoDetailsService,
  getCasesGeoService,
  getConcentrationsService,
  getFarmsGeoService,
  getGeographicSummaryService,
  getNearbyCasesService,
  getPalmsGeoService,
} from './geospatial.service';

const uuidSchema = z.string().uuid('Invalid caseId format');

export const getFarmsGeo = asyncHandler(async (req: Request, res: Response) => {
  const filter = bboxQuerySchema.parse(req.query);
  const data = await getFarmsGeoService(req.user!.id, req.user!.role, filter);
  res.status(200).json({ success: true, message: 'Farms GeoJSON retrieved', data });
});

export const getPalmsGeo = asyncHandler(async (req: Request, res: Response) => {
  const filter = bboxQuerySchema.parse(req.query);
  const data = await getPalmsGeoService(req.user!.id, req.user!.role, filter);
  res.status(200).json({ success: true, message: 'Palms GeoJSON retrieved', data });
});

export const getCasesGeo = asyncHandler(async (req: Request, res: Response) => {
  const filter = bboxQuerySchema.parse(req.query);
  const data = await getCasesGeoService(req.user!.id, req.user!.role, filter);
  res.status(200).json({ success: true, message: 'Cases GeoJSON retrieved', data });
});

export const getNearbyCases = asyncHandler(async (req: Request, res: Response) => {
  const q = nearbyCasesQuerySchema.parse(req.query);
  const data = await getNearbyCasesService(req.user!.id, req.user!.role, q.lat, q.lon, q.radiusKm, q.limit);
  res.status(200).json({ success: true, message: 'Nearby cases retrieved', data });
});

export const getGeographicSummary = asyncHandler(async (req: Request, res: Response) => {
  const filter = bboxQuerySchema.parse(req.query);
  const data = await getGeographicSummaryService(req.user!.id, req.user!.role, filter);
  res.status(200).json({ success: true, message: 'Geographic summary retrieved', data });
});

export const getCaseGeoDetails = asyncHandler(async (req: Request, res: Response) => {
  const caseId = uuidSchema.parse(req.params.caseId);
  const data = await getCaseGeoDetailsService(caseId, req.user!.id, req.user!.role);
  res.status(200).json({ success: true, message: 'Case details retrieved', data });
});

export const getConcentrations = asyncHandler(async (req: Request, res: Response) => {
  const filter = bboxQuerySchema.parse(req.query);
  const data = await getConcentrationsService(req.user!.id, req.user!.role, filter);
  res.status(200).json({ success: true, message: 'Geographic concentrations retrieved', data });
});
