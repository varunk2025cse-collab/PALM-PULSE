import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { MapView } from '../geospatial/components/MapView';
import { apiRequest } from '../../lib/apiClient';
import { CaseItem } from '../../types/api';
import { InspectionForm } from './InspectionForm';

interface InspectionHistoryItem {
  id: string;
  case_id: string;
  inspector_user_id: string;
  findings: string;
  inspected_at: string;
  created_at: string;
}

export function OfficerDashboard() {
  const { t } = useTranslation();
  const [selectedCaseId, setSelectedCaseId] = useState('');

  const casesQuery = useQuery({
    queryKey: ['cases'],
    queryFn: () => apiRequest<CaseItem[]>('/cases'),
  });

  const inspectionsQuery = useQuery({
    queryKey: ['inspections', selectedCaseId],
    queryFn: () => apiRequest<InspectionHistoryItem[]>(`/cases/${selectedCaseId}/inspections`),
    enabled: Boolean(selectedCaseId),
  });

  const cases = casesQuery.data ?? [];
  const suspectedCount = cases.filter((c) => c.status === 'suspected').length;
  const underReviewCount = cases.filter((c) => c.status === 'under_review').length;

  return (
    <div className="mx-auto max-w-3xl p-4 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#166534]">{t('officerTitle')}</h1>
        <button
          type="button"
          onClick={() => void casesQuery.refetch()}
          className="px-3 py-1.5 rounded border border-gray-300 text-sm font-medium bg-white"
        >
          {t('refresh')}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 bg-white rounded-lg border border-green-100">
          <p className="text-xs text-gray-600">{t('visibleCases')}</p>
          <p className="text-2xl font-bold text-[#166534]">{cases.length}</p>
        </div>
        <div className="p-3 bg-white rounded-lg border border-green-100">
          <p className="text-xs text-gray-600">{t('suspectedCases')}</p>
          <p className="text-2xl font-bold text-amber-700">{suspectedCount}</p>
        </div>
        <div className="p-3 bg-white rounded-lg border border-green-100">
          <p className="text-xs text-gray-600">{t('underReviewCases')}</p>
          <p className="text-2xl font-bold text-[#1D4ED8]">{underReviewCount}</p>
        </div>
      </div>

      {casesQuery.isLoading && <p role="status">Loading cases...</p>}
      {casesQuery.isError && (
        <div role="alert" className="p-3 rounded bg-red-50 text-red-800 text-sm">
          Failed to load cases.
        </div>
      )}
      {!casesQuery.isLoading && cases.length === 0 && (
        <p className="p-4 bg-white rounded-lg border text-sm text-gray-600">{t('noCases')}</p>
      )}

      <div className="grid gap-3">
        {cases.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCaseId(c.id)}
            className={`flex items-center justify-between p-3 rounded-lg border bg-white text-left ${
              selectedCaseId === c.id ? 'border-[#166534] bg-[#E8F5E9]' : 'border-gray-200'
            }`}
          >
            <div>
              <p className="font-medium">{c.suspected_condition ?? `Case ${c.id.slice(0, 8)}`}</p>
              <p className="text-xs text-gray-500">Priority: {c.priority}</p>
            </div>
            <StatusBadge status={c.status} />
          </button>
        ))}
      </div>

      {selectedCaseId && (
        <div className="space-y-6">
          <section className="p-4 bg-white rounded-xl border border-green-100 space-y-3">
            <h2 className="text-lg font-semibold">{t('inspectionHistory')}</h2>
            {inspectionsQuery.isLoading && <p role="status">Loading inspection history...</p>}
            {!inspectionsQuery.isLoading && (inspectionsQuery.data?.length ?? 0) === 0 && (
              <p className="text-sm text-gray-600">{t('noInspections')}</p>
            )}
            <ul className="space-y-2">
              {inspectionsQuery.data?.map((insp) => (
                <li key={insp.id} className="p-3 rounded border border-gray-200 text-sm">
                  <p className="font-medium">{insp.findings}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Inspected: {new Date(insp.inspected_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <InspectionForm caseId={selectedCaseId} />
        </div>
      )}

      <MapView />
    </div>
  );
}
