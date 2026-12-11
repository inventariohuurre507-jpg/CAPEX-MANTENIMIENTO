import type { MaintenanceActivity } from "@prisma/client";
import { differenceInCalendarDays } from "date-fns";
import { formatDate } from "@/lib/format";
import { maintenanceActivityProgress } from "@/lib/calc";

function Bar({
  start,
  end,
  progress,
  rangeStart,
  rangeDays,
  trackClass,
  fillClass,
}: {
  start: Date;
  end: Date;
  progress: number;
  rangeStart: Date;
  rangeDays: number;
  trackClass: string;
  fillClass: string;
}) {
  const offset = differenceInCalendarDays(start, rangeStart);
  const span = Math.max(differenceInCalendarDays(end, start), 1);
  const left = (offset / rangeDays) * 100;
  const width = Math.max((span / rangeDays) * 100, 0.6);
  return (
    <div
      className={`absolute h-2.5 rounded-full overflow-hidden shadow-sm ${trackClass}`}
      style={{ left: `${left}%`, width: `${width}%` }}
      title={`${formatDate(start)} → ${formatDate(end)} · ${progress}%`}
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r ${fillClass}`}
        style={{ width: `${Math.min(progress, 100)}%` }}
      />
    </div>
  );
}

export function DateGantt({ activities }: { activities: MaintenanceActivity[] }) {
  const dates = activities.flatMap((a) =>
    [a.plannedStart, a.plannedEnd, a.actualStart, a.actualEnd].filter((d): d is Date => !!d)
  );
  if (dates.length === 0) {
    return <div className="text-sm text-slate-400">Sin actividades con fechas.</div>;
  }
  const rangeStart = new Date(Math.min(...dates.map((d) => d.getTime())));
  const rangeEnd = new Date(Math.max(...dates.map((d) => d.getTime())));
  const rangeDays = Math.max(differenceInCalendarDays(rangeEnd, rangeStart), 1);

  const today = new Date();
  const todayOffset = differenceInCalendarDays(today, rangeStart);
  const showToday = todayOffset >= 0 && todayOffset <= rangeDays;
  const todayLeft = showToday
    ? `calc(200px + (100% - 200px) * ${todayOffset / rangeDays})`
    : undefined;

  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth: 600 }} className="relative">
        {showToday && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10 pointer-events-none"
            style={{ left: todayLeft }}
          >
            <span className="absolute -top-4 -translate-x-1/2 text-[9px] font-semibold text-amber-500 whitespace-nowrap">
              Hoy
            </span>
          </div>
        )}

        <div className="flex text-[10px] text-slate-400 border-b border-slate-100 pb-1 mb-2">
          <div style={{ width: 200 }} />
          <div className="flex-1 flex justify-between font-medium">
            <span>{formatDate(rangeStart)}</span>
            <span>{formatDate(rangeEnd)}</span>
          </div>
        </div>
        {activities.map((a, idx) => {
          const progress = maintenanceActivityProgress(a);
          return (
            <div
              key={a.id}
              className={`flex items-center mb-1 rounded ${idx % 2 === 0 ? "bg-slate-50/60" : ""}`}
            >
              <div className="pr-2 text-xs text-slate-600 truncate py-1" style={{ width: 200 }}>
                {a.name}
              </div>
              <div className="relative flex-1 h-6">
                <div className="absolute inset-0 flex flex-col justify-center gap-0.5">
                  {a.plannedStart && a.plannedEnd && (
                    <Bar
                      start={a.plannedStart}
                      end={a.plannedEnd}
                      progress={progress}
                      rangeStart={rangeStart}
                      rangeDays={rangeDays}
                      trackClass="bg-teal-100"
                      fillClass="from-teal-400 to-teal-500"
                    />
                  )}
                  {a.actualStart && a.actualEnd && (
                    <Bar
                      start={a.actualStart}
                      end={a.actualEnd}
                      progress={progress}
                      rangeStart={rangeStart}
                      rangeDays={rangeDays}
                      trackClass="bg-emerald-100"
                      fillClass="from-emerald-400 to-emerald-600"
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex gap-4 text-[11px] text-slate-500 mt-2">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-full bg-gradient-to-r from-teal-400 to-teal-500 inline-block" /> Planned
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 inline-block" /> Real
          </div>
        </div>
      </div>
    </div>
  );
}
