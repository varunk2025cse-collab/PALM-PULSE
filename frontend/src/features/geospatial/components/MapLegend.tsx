export function MapLegend() {
  const items = [
    { label: 'Suspected (?)', color: 'bg-amber-400' },
    { label: 'Under Review (...)', color: 'bg-blue-500' },
    { label: 'Confirmed (✓)', color: 'bg-green-700' },
    { label: 'Ruled Out (✕)', color: 'bg-gray-400' },
    { label: 'Closed (■)', color: 'bg-slate-600' },
  ];

  return (
    <div aria-label="Map Legend" className="flex flex-wrap gap-3 text-xs p-2 bg-white rounded border border-gray-200">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`w-3 h-3 rounded-full ${item.color}`} />
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}
