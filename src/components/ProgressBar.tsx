export function ProgressBar({ value, colorClass = "bg-indigo-500" }: { value: number; colorClass?: string }) {
  const pct = Math.max(0, Math.min(value, 100));
  return (
    <div className="flex items-center gap-2 min-w-[90px]">
      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-500 tabular-nums w-8 text-right">{pct.toFixed(0)}%</span>
    </div>
  );
}
