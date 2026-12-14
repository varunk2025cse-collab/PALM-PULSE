import { CaseStatus } from '../types/api';

const STATUS_META: Record<CaseStatus, { label: string; symbol: string; classes: string }> = {
  suspected: { label: 'Suspected', symbol: '?', classes: 'bg-amber-100 text-amber-900 border-amber-300' },
  under_review: { label: 'Under Review', symbol: '...', classes: 'bg-blue-100 text-blue-900 border-blue-300' },
  confirmed: { label: 'Confirmed', symbol: '✓', classes: 'bg-green-100 text-green-900 border-green-300' },
  ruled_out: { label: 'Ruled Out', symbol: '✕', classes: 'bg-gray-100 text-gray-800 border-gray-300' },
  closed: { label: 'Closed', symbol: '■', classes: 'bg-slate-100 text-slate-800 border-slate-300' },
};

export function StatusBadge({ status }: { status: CaseStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.suspected;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.classes}`}>
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}
