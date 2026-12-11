const COLORS: Record<string, string> = {
  UPCOMING: "bg-slate-100 text-slate-600 ring-slate-200",
  ONGOING: "bg-blue-50 text-blue-700 ring-blue-200",
  CLOSED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  OPEN: "bg-amber-50 text-amber-700 ring-amber-200",
  BUDGET: "bg-slate-100 text-slate-600 ring-slate-200",
  COMMITTED: "bg-amber-50 text-amber-700 ring-amber-200",
  EXECUTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const LABELS: Record<string, string> = {
  UPCOMING: "Upcoming",
  ONGOING: "Ongoing",
  CLOSED: "Closed",
  OPEN: "Open",
  BUDGET: "Budget",
  COMMITTED: "Committed",
  EXECUTED: "Executed",
};

export function StatusBadge({ status }: { status: string }) {
  const colorClass = COLORS[status] ?? "bg-slate-100 text-slate-600 ring-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${colorClass}`}
    >
      {LABELS[status] ?? status}
    </span>
  );
}

export function ExecutionBadge({ pct }: { pct: number }) {
  const colorClass =
    pct > 100
      ? "bg-rose-50 text-rose-700 ring-rose-200"
      : pct >= 90
        ? "bg-amber-50 text-amber-700 ring-amber-200"
        : "bg-emerald-50 text-emerald-700 ring-emerald-200";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${colorClass}`}
    >
      {pct.toFixed(0)}%
    </span>
  );
}

export function DelayBadge({ days }: { days: number | null }) {
  if (days == null) {
    return <span className="text-slate-400 text-xs">—</span>;
  }
  const colorClass =
    days > 0
      ? "bg-rose-50 text-rose-700 ring-rose-200"
      : "bg-emerald-50 text-emerald-700 ring-emerald-200";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${colorClass}`}
    >
      {days > 0 ? "+" : ""}
      {days}d
    </span>
  );
}
