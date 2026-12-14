import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { MapView } from '../geospatial/components/MapView';
import { apiRequest } from '../../lib/apiClient';
import { CaseItem } from '../../types/api';

interface ReviewDossier {
  case: CaseItem;
  observations: Array<{ id: string; observation_type: string; symptoms: string[]; notes: string | null; observed_at: string }>;
  inspections: Array<{ id: string; findings: string; inspected_at: string }>;
  screeningResults: Array<{
    id: string;
    priority: string;
    rule_engine_version: string;
    contributing_factors: string[];
    missing_information: string[];
    review_label: string;
  }>;
  expertAssessments: Array<{ id: string; assessment_notes: string; decision_reason: string; created_at: string }>;
}

export function ExpertDashboard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [officerId, setOfficerId] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const casesQuery = useQuery({
    queryKey: ['cases'],
    queryFn: () => apiRequest<CaseItem[]>('/cases'),
  });

  const dossierQuery = useQuery({
    queryKey: ['dossier', selectedCaseId],
    queryFn: () => apiRequest<ReviewDossier>(`/cases/${selectedCaseId}/review`),
    enabled: Boolean(selectedCaseId),
  });

  const handleConfirm = async (status: 'confirmed' | 'ruled_out') => {
    if (!selectedCaseId || !reason.trim()) {
      setActionMsg('Decision reason is required');
      return;
    }
    setActionMsg(null);
    await apiRequest(`/cases/${selectedCaseId}/expert-assessments`, {
      method: 'POST',
      body: JSON.stringify({ assessmentNotes: notes.trim() || reason.trim(), decisionReason: reason.trim() }),
    });
    await apiRequest(`/cases/${selectedCaseId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason: reason.trim() }),
    });
    setNotes('');
    setReason('');
    setActionMsg(`Case marked as ${status}`);
    await qc.invalidateQueries({ queryKey: ['cases'] });
    await qc.invalidateQueries({ queryKey: ['dossier', selectedCaseId] });
  };

  const handleRequestInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !officerId.trim() || !reason.trim()) return;
    await apiRequest(`/cases/${selectedCaseId}/request-inspection`, {
      method: 'POST',
      body: JSON.stringify({ assignedOfficerId: officerId.trim(), reason: reason.trim() }),
    });
    setOfficerId('');
    setActionMsg('Inspection requested');
    await qc.invalidateQueries({ queryKey: ['cases'] });
    await qc.invalidateQueries({ queryKey: ['dossier', selectedCaseId] });
  };

  return (
    <div className="mx-auto max-w-3xl p-4 space-y-6">
      <h1 className="text-2xl font-bold text-[#166534]">Agricultural Expert Review</h1>
      <p role="note" className="text-sm bg-[#E8F5E9] text-[#166534] p-3 rounded-lg border border-green-200">
        {t('screeningNotice')}
      </p>

      {casesQuery.isLoading && <p role="status">Loading cases...</p>}
      <div className="space-y-2">
        {casesQuery.data?.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCaseId(c.id)}
            className={`w-full flex items-center justify-between p-3 rounded-lg border bg-white text-left ${
              selectedCaseId === c.id ? 'border-[#166534] bg-[#E8F5E9]' : 'border-gray-200'
            }`}
          >
            <span>{c.suspected_condition ?? `Case ${c.id.slice(0, 8)}`}</span>
            <StatusBadge status={c.status} />
          </button>
        ))}
      </div>

      {dossierQuery.data && (
        <div className="p-4 bg-white rounded-xl border border-green-100 space-y-4">
          <h2 className="text-lg font-semibold">Case Review Dossier</h2>

          <div className="p-3 rounded bg-amber-50 border border-amber-200 text-sm space-y-1">
            <p className="font-semibold">Automated Screening (Preliminary Only)</p>
            <p>
              Label: {dossierQuery.data.screeningResults[0]?.review_label ?? 'No screening yet'} | Priority:{' '}
              {dossierQuery.data.screeningResults[0]?.priority ?? 'N/A'}
            </p>
            {dossierQuery.data.screeningResults[0]?.contributing_factors?.length > 0 && (
              <p>Factors: {dossierQuery.data.screeningResults[0].contributing_factors.join(', ')}</p>
            )}
            {dossierQuery.data.screeningResults[0]?.missing_information?.length > 0 && (
              <p>Missing: {dossierQuery.data.screeningResults[0].missing_information.join(', ')}</p>
            )}
          </div>

          <div className="text-sm space-y-1">
            <p className="font-semibold">Observations ({dossierQuery.data.observations.length})</p>
            {dossierQuery.data.observations.map((o) => (
              <p key={o.id} className="text-gray-700">
                • {o.symptoms.join(', ') || 'No symptoms'} — {o.notes ?? 'No notes'}
              </p>
            ))}
          </div>

          <div className="text-sm space-y-1">
            <p className="font-semibold">Field Inspections ({dossierQuery.data.inspections.length})</p>
            {dossierQuery.data.inspections.map((i) => (
              <p key={i.id} className="text-gray-700">• {i.findings}</p>
            ))}
          </div>

          {dossierQuery.data.case.status === 'suspected' && (
            <form onSubmit={handleRequestInspection} className="flex flex-wrap gap-2 pt-2 border-t">
              <input
                aria-label="Officer UUID"
                value={officerId}
                onChange={(e) => setOfficerId(e.target.value)}
                placeholder="Field Officer UUID"
                className="flex-1 rounded border p-2 text-sm"
              />
              <button type="submit" className="px-3 py-2 rounded bg-[#1D4ED8] text-white text-sm font-medium">
                Request Inspection
              </button>
            </form>
          )}

          <div className="space-y-3 pt-2 border-t">
            <textarea
              aria-label="Assessment notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Expert assessment notes"
              className="w-full rounded border p-2"
            />
            <input
              aria-label="Decision reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Decision reason (required)"
              className="w-full rounded border p-2"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleConfirm('confirmed')}
                className="px-4 py-2 rounded bg-[#166534] text-white font-medium"
              >
                Confirm Case
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm('ruled_out')}
                className="px-4 py-2 rounded bg-gray-700 text-white font-medium"
              >
                Rule Out
              </button>
            </div>
            {actionMsg && <p role="status" className="text-sm text-[#1D4ED8]">{actionMsg}</p>}
          </div>
        </div>
      )}

      <MapView />
    </div>
  );
}
