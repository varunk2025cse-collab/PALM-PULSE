import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { apiRequest } from '../../lib/apiClient';
import { offlineDb, OfflineObservationDraft } from '../../lib/offlineDb';
import { CaseItem, Farm, Observation, Palm } from '../../types/api';

const SYMPTOMS = [
  'yellowing_leaves',
  'leaflet_flaccidity',
  'leaflet_necrosis',
  'reduced_crown',
  'unusual_nut_production',
  'unknown',
] as const;

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function FarmerDashboard() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedPalmId, setSelectedPalmId] = useState('');
  const [newFarmName, setNewFarmName] = useState('');

  // Palm registration state
  const [palmTag, setPalmTag] = useState('');
  const [palmVariety, setPalmVariety] = useState('');
  const [palmStatusMsg, setPalmStatusMsg] = useState<string | null>(null);

  // Observation & review state
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [isSubmittingObs, setIsSubmittingObs] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [lastObsId, setLastObsId] = useState<string | null>(null);

  // Photo upload state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoStatus, setPhotoStatus] = useState<'idle' | 'uploading' | 'confirmed' | 'failed'>('idle');

  const farmsQuery = useQuery({
    queryKey: ['farms'],
    queryFn: () => apiRequest<Farm[]>('/farms'),
  });

  const palmsQuery = useQuery({
    queryKey: ['palms', selectedFarmId],
    queryFn: () => apiRequest<Palm[]>(`/farms/${selectedFarmId}/palms`),
    enabled: Boolean(selectedFarmId),
  });

  const casesQuery = useQuery({
    queryKey: ['cases'],
    queryFn: () => apiRequest<CaseItem[]>('/cases'),
  });

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFarmName.trim()) return;
    await apiRequest('/farms', {
      method: 'POST',
      body: JSON.stringify({ name: newFarmName.trim(), district: 'Coimbatore' }),
    });
    setNewFarmName('');
    await qc.invalidateQueries({ queryKey: ['farms'] });
  };

  const handleCreatePalm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarmId || !palmTag.trim()) return;
    setPalmStatusMsg(null);
    try {
      await apiRequest(`/farms/${selectedFarmId}/palms`, {
        method: 'POST',
        body: JSON.stringify({
          palmTag: palmTag.trim(),
          variety: palmVariety.trim() || undefined,
        }),
      });
      setPalmTag('');
      setPalmVariety('');
      setPalmStatusMsg(t('palmAdded'));
      await qc.invalidateQueries({ queryKey: ['palms', selectedFarmId] });
    } catch (err) {
      setPalmStatusMsg(err instanceof Error ? err.message : 'Failed to register palm');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPhotoError(t('photoInvalidType'));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setPhotoError(t('photoTooLarge'));
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const uploadPhotoForObservation = async (observationId: string, file: File) => {
    setPhotoStatus('uploading');
    try {
      const uploadMeta = await apiRequest<{ mediaId: string }>(`/observations/${observationId}/media/upload-url`, {
        method: 'POST',
        body: JSON.stringify({
          mediaType: 'image',
          mimeType: file.type,
          fileSizeBytes: file.size,
          idempotencyKey: crypto.randomUUID(),
          clientCreatedAt: new Date().toISOString(),
        }),
      });
      await apiRequest(`/observations/${observationId}/media/confirm`, {
        method: 'POST',
        body: JSON.stringify({ mediaId: uploadMeta.mediaId }),
      });
      setPhotoStatus('confirmed');
    } catch {
      setPhotoStatus('failed');
    }
  };

  const handleObservationSubmit = async (existingDraft?: OfflineObservationDraft) => {
    if (!selectedFarmId && !existingDraft) return;
    if (isSubmittingObs) return;
    setIsSubmittingObs(true);

    const draft: OfflineObservationDraft = existingDraft ?? {
      idempotencyKey: crypto.randomUUID(),
      farmId: selectedFarmId,
      palmId: selectedPalmId || null,
      symptoms,
      notes,
      clientCreatedAt: new Date().toISOString(),
      status: 'pending',
    };

    const draftId = draft.id ?? (await offlineDb.observationDrafts.add(draft));
    setSyncMessage(t('pendingSync'));

    try {
      const created = await apiRequest<Observation>('/observations', {
        method: 'POST',
        body: JSON.stringify({
          farmId: draft.farmId,
          palmId: draft.palmId,
          observationType: 'farmer_report',
          symptoms: draft.symptoms,
          notes: draft.notes || undefined,
          idempotencyKey: draft.idempotencyKey,
          clientCreatedAt: draft.clientCreatedAt,
        }),
      });
      await offlineDb.observationDrafts.update(draftId, { status: 'synced' });
      setSyncMessage(t('synced'));
      setLastObsId(created.id);

      if (photoFile) {
        await uploadPhotoForObservation(created.id, photoFile);
      }

      setSymptoms([]);
      setNotes('');
      setIsReviewing(false);
    } catch (err) {
      await offlineDb.observationDrafts.update(draftId, {
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Sync failed',
      });
      setSyncMessage(t('failedSync'));
    } finally {
      setIsSubmittingObs(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-4 space-y-6">
      <h1 className="text-2xl font-bold text-[#166534]">{t('farmerDashboard')}</h1>

      <section className="p-4 bg-white rounded-xl border border-green-100 space-y-3">
        <h2 className="text-lg font-semibold">{t('myFarms')}</h2>
        {farmsQuery.isLoading && <p role="status">Loading farms...</p>}
        <ul className="space-y-2">
          {farmsQuery.data?.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  setSelectedFarmId(f.id);
                  setSelectedPalmId('');
                }}
                className={`w-full text-left p-3 rounded-lg border ${
                  selectedFarmId === f.id ? 'bg-[#E8F5E9] border-[#166534]' : 'border-gray-200'
                }`}
              >
                <span className="font-medium">{f.name}</span>
                {f.village && <span className="text-sm text-gray-600 ml-2">({f.village})</span>}
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={handleCreateFarm} className="flex gap-2 pt-2">
          <input
            aria-label={t('newFarmName')}
            value={newFarmName}
            onChange={(e) => setNewFarmName(e.target.value)}
            placeholder={t('newFarmName')}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#166534] text-white font-medium">
            {t('addFarm')}
          </button>
        </form>
      </section>

      {selectedFarmId && (
        <section className="p-4 bg-white rounded-xl border border-green-100 space-y-3">
          <h2 className="text-lg font-semibold">{t('registerPalm')}</h2>
          <form onSubmit={handleCreatePalm} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              aria-label={t('palmTag')}
              value={palmTag}
              onChange={(e) => setPalmTag(e.target.value)}
              placeholder={t('palmTag')}
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <input
              aria-label={t('variety')}
              value={palmVariety}
              onChange={(e) => setPalmVariety(e.target.value)}
              placeholder={t('variety')}
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#166534] text-white font-medium">
              {t('addPalm')}
            </button>
          </form>
          {palmStatusMsg && <p role="status" className="text-sm text-[#166534]">{palmStatusMsg}</p>}
        </section>
      )}

      <section className="p-4 bg-white rounded-xl border border-green-100 space-y-4">
        <h2 className="text-lg font-semibold">{t('reportSymptoms')}</h2>
        {!isReviewing ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="palm-select" className="block text-sm font-medium mb-1">
                {t('selectPalm')}
              </label>
              <select
                id="palm-select"
                value={selectedPalmId}
                onChange={(e) => setSelectedPalmId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
              >
                <option value="">{t('farmLevel')}</option>
                {palmsQuery.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.palm_tag} ({p.health_status})
                  </option>
                ))}
              </select>
            </div>

            <fieldset>
              <legend className="text-sm font-medium mb-1">{t('symptoms')}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SYMPTOMS.map((s) => (
                  <label key={s} className="flex items-center gap-2 p-2 rounded border border-gray-200">
                    <input
                      type="checkbox"
                      checked={symptoms.includes(s)}
                      onChange={() =>
                        setSymptoms((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))
                      }
                      className="w-5 h-5"
                    />
                    <span className="text-sm">{s.replace(/_/g, ' ')}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="obs-notes" className="block text-sm font-medium mb-1">
                {t('notes')}
              </label>
              <textarea
                id="obs-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>

            <div>
              <label htmlFor="photo-input" className="block text-sm font-medium mb-1">
                {t('attachPhoto')}
              </label>
              <input id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} />
              {photoError && <p role="alert" className="text-xs text-red-700 mt-1">{photoError}</p>}
              {photoPreview && <img src={photoPreview} alt="Preview" className="mt-2 h-24 rounded border object-cover" />}
            </div>

            <button
              type="button"
              disabled={!selectedFarmId}
              onClick={() => setIsReviewing(true)}
              className="w-full py-3 rounded-lg bg-[#166534] text-white font-semibold disabled:opacity-50"
            >
              {t('reviewReport')}
            </button>
          </div>
        ) : (
          <div className="space-y-3 bg-[#E8F5E9] p-4 rounded-lg">
            <h3 className="font-semibold">{t('reviewReport')}</h3>
            <p className="text-sm">{t('symptoms')}: {symptoms.join(', ') || 'None'}</p>
            <p className="text-sm">{t('notes')}: {notes || '—'}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsReviewing(false)}
                className="px-4 py-2 rounded border border-gray-400 bg-white"
              >
                {t('editReport')}
              </button>
              <button
                type="button"
                disabled={isSubmittingObs}
                onClick={() => void handleObservationSubmit()}
                className="flex-1 py-2 rounded bg-[#166534] text-white font-semibold disabled:opacity-50"
              >
                {t('confirmSubmit')}
              </button>
            </div>
          </div>
        )}

        {syncMessage && <p role="status" className="text-sm font-medium text-[#1D4ED8]">{syncMessage}</p>}
        {photoStatus === 'confirmed' && <p className="text-sm text-[#166534]">{t('photoConfirmed')}</p>}
        {photoStatus === 'failed' && lastObsId && photoFile && (
          <button
            type="button"
            onClick={() => void uploadPhotoForObservation(lastObsId, photoFile)}
            className="px-3 py-1.5 rounded bg-amber-600 text-white text-sm"
          >
            {t('retryUpload')}
          </button>
        )}
      </section>

      <section className="p-4 bg-white rounded-xl border border-green-100 space-y-2">
        <h2 className="text-lg font-semibold">{t('caseTracking')}</h2>
        {casesQuery.data?.map((c) => (
          <div key={c.id} className="flex items-center justify-between p-3 rounded border border-gray-200">
            <span className="text-sm font-medium">{c.suspected_condition ?? 'Health Case'}</span>
            <StatusBadge status={c.status} />
          </div>
        ))}
      </section>
    </div>
  );
}
