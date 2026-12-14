import Dexie, { Table } from 'dexie';

export interface OfflineObservationDraft {
  id?: number;
  idempotencyKey: string;
  farmId: string;
  palmId: string | null;
  symptoms: string[];
  notes: string;
  clientCreatedAt: string;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  errorMessage?: string;
}

export interface OfflineInspectionDraft {
  id?: number;
  idempotencyKey: string;
  caseId: string;
  findings: string;
  checklist: Record<string, boolean>;
  inspectedAt: string;
  clientCreatedAt: string;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  errorMessage?: string;
}

class PalmPulseOfflineDB extends Dexie {
  observationDrafts!: Table<OfflineObservationDraft, number>;
  inspectionDrafts!: Table<OfflineInspectionDraft, number>;

  constructor() {
    super('palmpulse_offline');
    this.version(1).stores({
      observationDrafts: '++id, idempotencyKey, farmId, status',
    });
    this.version(2).stores({
      observationDrafts: '++id, idempotencyKey, farmId, status',
      inspectionDrafts: '++id, idempotencyKey, caseId, status',
    });
  }
}

export const offlineDb = new PalmPulseOfflineDB();
