import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import { StatusBadge } from '../../../components/StatusBadge';
import { CaseStatus } from '../../../types/api';
import { BBoxBounds, fetchCasesGeo, fetchGeographicSummary, GeoJsonCaseFeature } from '../api/geospatialApi';
import { MapLegend } from './MapLegend';

const STATUS_COLORS: Record<CaseStatus, string> = {
  suspected: '#f59e0b',
  under_review: '#3b82f6',
  confirmed: '#15803d',
  ruled_out: '#9ca3af',
  closed: '#475569',
};

function ViewportWatcher({ onBoundsChange }: { onBoundsChange: (b: BBoxBounds) => void }) {
  const map = useMapEvents({
    moveend: () => {
      const b = map.getBounds();
      onBoundsChange({
        west: b.getWest(),
        south: b.getSouth(),
        east: b.getEast(),
        north: b.getNorth(),
      });
    },
  });
  return null;
}

export function MapView() {
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [rawBounds, setRawBounds] = useState<BBoxBounds | null>(null);
  const [debouncedBounds, setDebouncedBounds] = useState<BBoxBounds | null>(null);
  const [selectedCase, setSelectedCase] = useState<GeoJsonCaseFeature | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedBounds(rawBounds), 300);
    return () => clearTimeout(t);
  }, [rawBounds]);

  const casesGeoQuery = useQuery({
    queryKey: ['geospatial-cases', statusFilter, priorityFilter, debouncedBounds],
    queryFn: () =>
      fetchCasesGeo({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        bounds: debouncedBounds,
      }),
  });

  const summaryQuery = useQuery({
    queryKey: ['geospatial-summary'],
    queryFn: fetchGeographicSummary,
  });

  const features = casesGeoQuery.data?.features ?? [];

  return (
    <section aria-label="Geospatial Case Map" className="p-4 bg-white rounded-xl border border-green-100 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#166534]">Geographic Case Intelligence</h2>
        <div className="flex gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="suspected">Suspected</option>
            <option value="under_review">Under Review</option>
            <option value="confirmed">Confirmed</option>
            <option value="ruled_out">Ruled Out</option>
            <option value="closed">Closed</option>
          </select>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>

      {summaryQuery.data && (
        <p role="note" className="text-xs bg-[#E8F5E9] text-[#166534] p-2.5 rounded border border-green-200">
          {summaryQuery.data.disclaimer} (Suspected: {summaryQuery.data.suspected_count}, Under Review:{' '}
          {summaryQuery.data.under_review_count}, Confirmed: {summaryQuery.data.confirmed_count})
        </p>
      )}

      <MapLegend />

      <div className="h-72 w-full rounded-lg overflow-hidden border border-gray-200">
        <MapContainer center={[10.6589, 77.0082]} zoom={10} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ViewportWatcher onBoundsChange={setRawBounds} />
          {features.map((f) => (
            <CircleMarker
              key={f.id}
              center={[f.geometry.coordinates[1], f.geometry.coordinates[0]]}
              radius={8}
              pathOptions={{
                color: STATUS_COLORS[f.properties.status] ?? '#f59e0b',
                fillColor: STATUS_COLORS[f.properties.status] ?? '#f59e0b',
                fillOpacity: 0.8,
              }}
              eventHandlers={{ click: () => setSelectedCase(f) }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-semibold">{f.properties.suspected_condition ?? `Case ${f.id.slice(0, 8)}`}</p>
                  <p>Status: {f.properties.status} | Priority: {f.properties.priority}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      {casesGeoQuery.isLoading && <p role="status">Loading geographic cases...</p>}
      {casesGeoQuery.isError && <p role="alert" className="text-sm text-red-700">Failed to load map data.</p>}

      {!casesGeoQuery.isLoading && features.length === 0 && (
        <p className="text-sm text-gray-600">No geolocated cases match the selected filters.</p>
      )}

      {/* Accessible list fallback */}
      <div className="grid gap-2 max-h-48 overflow-y-auto">
        {features.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setSelectedCase(f)}
            className={`flex items-center justify-between p-2.5 rounded border text-left text-sm ${
              selectedCase?.id === f.id ? 'border-[#166534] bg-[#E8F5E9]' : 'border-gray-200'
            }`}
          >
            <span>
              {f.properties.suspected_condition ?? `Case ${f.id.slice(0, 8)}`} (
              {f.geometry.coordinates[1].toFixed(4)}, {f.geometry.coordinates[0].toFixed(4)})
            </span>
            <StatusBadge status={f.properties.status} />
          </button>
        ))}
      </div>

      {selectedCase && (
        <div className="p-3 rounded bg-[#FFF7ED] border border-amber-200 text-sm space-y-1">
          <p className="font-semibold">Selected Case: {selectedCase.id.slice(0, 8)}</p>
          <p>Priority: {selectedCase.properties.priority}</p>
          <p>
            Coordinates: {selectedCase.geometry.coordinates[1].toFixed(5)},{' '}
            {selectedCase.geometry.coordinates[0].toFixed(5)}
          </p>
        </div>
      )}
    </section>
  );
}
