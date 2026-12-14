import { apiRequest } from '../../../lib/apiClient';
import { CaseStatus } from '../../../types/api';

export interface GeoJsonCaseFeature {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: {
    id: string;
    farm_id: string;
    palm_id: string | null;
    status: CaseStatus;
    priority: string;
    suspected_condition: string | null;
    created_at: string;
  };
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonCaseFeature[];
}

export interface GeographicSummary {
  total_cases: number;
  suspected_count: number;
  under_review_count: number;
  confirmed_count: number;
  ruled_out_count: number;
  closed_count: number;
  farms_represented: number;
  palms_represented: number;
  disclaimer: string;
}

export interface BBoxBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export function fetchCasesGeo(params: { status?: string; priority?: string; bounds?: BBoxBounds | null }) {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.priority) q.set('priority', params.priority);
  if (params.bounds) {
    q.set('west', String(params.bounds.west));
    q.set('south', String(params.bounds.south));
    q.set('east', String(params.bounds.east));
    q.set('north', String(params.bounds.north));
  }
  const qs = q.toString();
  return apiRequest<GeoJsonFeatureCollection>(`/geospatial/cases${qs ? `?${qs}` : ''}`);
}

export function fetchGeographicSummary() {
  return apiRequest<GeographicSummary>('/geospatial/summary');
}
