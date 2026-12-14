import { verifyOrganizationMembership } from '../../middleware/authorize';
import { UserRole } from '../auth/auth.types';
import { getCaseByIdService } from '../cases/cases.service';
import {
  BBoxFilter,
  queryAuthorizedCasesGeo,
  queryAuthorizedFarmsGeo,
  queryAuthorizedPalmsGeo,
  queryGeographicSummary,
  queryGridConcentrations,
  queryNearbyCases,
} from './geospatial.repository';

function toFeatureCollection(rows: Array<{ id: string; geometry: unknown; [key: string]: unknown }>) {
  return {
    type: 'FeatureCollection' as const,
    features: rows.map(({ id, geometry, ...properties }) => ({
      type: 'Feature' as const,
      id,
      geometry,
      properties: { id, ...properties },
    })),
  };
}

export async function getFarmsGeoService(userId: string, role: UserRole, filter: BBoxFilter) {
  if (filter.organizationId && role !== 'system_admin') {
    await verifyOrganizationMembership(filter.organizationId, userId);
  }
  const rows = await queryAuthorizedFarmsGeo(userId, role === 'system_admin', filter);
  return toFeatureCollection(rows);
}

export async function getPalmsGeoService(userId: string, role: UserRole, filter: BBoxFilter) {
  const rows = await queryAuthorizedPalmsGeo(userId, role === 'system_admin', filter);
  return toFeatureCollection(rows);
}

export async function getCasesGeoService(userId: string, role: UserRole, filter: BBoxFilter) {
  if (filter.organizationId && role !== 'system_admin') {
    await verifyOrganizationMembership(filter.organizationId, userId);
  }
  const rows = await queryAuthorizedCasesGeo(userId, role === 'system_admin', filter);
  return toFeatureCollection(rows);
}

export async function getNearbyCasesService(
  userId: string,
  role: UserRole,
  lat: number,
  lon: number,
  radiusKm: number,
  limit: number
) {
  const rows = await queryNearbyCases(userId, role === 'system_admin', lat, lon, radiusKm, limit);
  return toFeatureCollection(rows);
}

export async function getGeographicSummaryService(userId: string, role: UserRole, filter: BBoxFilter) {
  if (filter.organizationId && role !== 'system_admin') {
    await verifyOrganizationMembership(filter.organizationId, userId);
  }
  const summary = await queryGeographicSummary(userId, role === 'system_admin', filter);
  return {
    ...summary,
    disclaimer: 'Geographic concentration is for operational prioritization only and does not confirm disease transmission or outbreak.',
  };
}

export async function getCaseGeoDetailsService(caseId: string, userId: string, role: UserRole) {
  return getCaseByIdService(caseId, userId, role);
}

export async function getConcentrationsService(userId: string, role: UserRole, filter: BBoxFilter) {
  if (filter.organizationId && role !== 'system_admin') {
    await verifyOrganizationMembership(filter.organizationId, userId);
  }
  const groups = await queryGridConcentrations(userId, role === 'system_admin', filter);
  return {
    algorithm: 'postgis_st_snap_to_grid',
    gridDegrees: 0.02,
    minGroupThreshold: 2,
    disclaimer: 'Geographic report/case concentrations are for inspection prioritization only—not disease diagnoses or verified outbreaks.',
    groups,
  };
}
