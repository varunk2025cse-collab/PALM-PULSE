import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/apiClient';
import { offlineDb, OfflineInspectionDraft } from '../../lib/offlineDb';

const CHECKLIST_ITEMS = [
  'yellowing_leaves',
  'leaflet_flaccidity',
  'leaflet_necrosis',
  'reduced_crown',
] as const;

export function InspectionForm({ caseId }: { caseId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [findings, setFindings] = useState('');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [failedDraft, setFailedDraft] = useState<OfflineInspectionDraft | null>(null);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS not supported on this device');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.longitude, pos.coords.latitude]);
        setGpsStatus('GPS captured');
      },
      () => {
        setGpsStatus('Location permission denied — continuing without GPS');
      }
    );
  };

  const submitDraft = async (existingDraft?: OfflineInspectionDraft) => {
    if (isSubmitting) return;
    const text = existingDraft ? existingDraft.findings : findings.trim();
    if (text.length < 2) {
      setStatusMsg('Findings must be at least 2 characters');
      return;
    }

    setIsSubmitting(true);
    setStatusMsg(t('pendingSync'));

    const draft: OfflineInspectionDraft = existingDraft ?? {
      idempotencyKey: crypto.randomUUID(),
      caseId,
      findings: text,
      checklist,
      inspectedAt: new Date().toISOString(),
      clientCreatedAt: new Date().toISOString(),
      status: 'pending',
    };

    let draftId: number | undefined = draft.id;
    try {
      if (!draftId) draftId = await offlineDb.inspectionDrafts.add(draft);
    } catch {
      // IndexedDB unavailable in restricted environment
    }
    setStatusMsg(t('pendingSync'));

    try {
      await apiRequest(`/cases/${caseId}/inspections`, {
        method: 'POST',
        body: JSON.stringify({
          checklist: draft.checklist,
          findings: draft.findings,
          location: coords ? { type: 'Point', coordinates: coords } : undefined,
          inspectedAt: draft.inspectedAt,
          idempotencyKey: draft.idempotencyKey,
          clientCreatedAt: draft.clientCreatedAt,
        }),
      });
      if (draftId) {
        await offlineDb.inspectionDrafts.update(draftId, { status: 'synced' }).catch(() => {});
      }
      setFailedDraft(null);
      setFindings('');
      setChecklist({});
      setStatusMsg(t('synced'));
      await qc.invalidateQueries({ queryKey: ['inspections', caseId] });
      await qc.invalidateQueries({ queryKey: ['cases'] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      if (draftId) {
        await offlineDb.inspectionDrafts.update(draftId, { status: 'failed', errorMessage: msg }).catch(() => {});
      }
      setFailedDraft({ ...draft, id: draftId, status: 'failed', errorMessage: msg });
      setStatusMsg(`${t('failedSync')}: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitDraft();
      }}
      className="p-4 bg-white rounded-xl border border-green-100 space-y-4"
    >
      <h2 className="text-lg font-semibold text-[#166534]">{t('recordInspection')}</h2>

      <fieldset>
        <legend className="text-sm font-medium mb-1">{t('symptoms')}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CHECKLIST_ITEMS.map((item) => (
            <label key={item} className="flex items-center gap-2 p-2 rounded border border-gray-200">
              <input
                type="checkbox"
                checked={Boolean(checklist[item])}
                onChange={() => setChecklist((prev) => ({ ...prev, [item]: !prev[item] }))}
                className="w-5 h-5"
              />
              <span className="text-sm">{item.replace(/_/g, ' ')}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="officer-findings" className="block text-sm font-medium mb-1">
          {t('findingsLabel')}
        </label>
        <textarea
          id="officer-findings"
          value={findings}
          onChange={(e) => setFindings(e.target.value)}
          rows={4}
          className="w-full rounded-lg border border-gray-300 p-3"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleCaptureGps}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm font-medium"
        >
          {t('captureGps')}
        </button>
        {gpsStatus && <span className="text-xs text-gray-600">{gpsStatus}</span>}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3 rounded-lg bg-[#166534] text-white font-semibold disabled:opacity-50"
      >
        {t('submitInspection')}
      </button>

      {statusMsg && (
        <p role="status" className="text-sm font-medium text-[#1D4ED8]">
          {statusMsg}
        </p>
      )}

      {failedDraft && (
        <button
          type="button"
          onClick={() => void submitDraft(failedDraft)}
          className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium"
        >
          {t('retryInspection')}
        </button>
      )}
    </form>
  );
}
