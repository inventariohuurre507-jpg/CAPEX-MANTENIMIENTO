import type { CapexActivity, CapexPhase } from "@prisma/client";
import { phaseProgress, projectProgress, stepProgress } from "@/lib/calc";

type PhaseWithActivities = CapexPhase & { activities: CapexActivity[]; groupLabel?: string | null };

function Bar({
  startWeek,
  durationWeeks,
  progress,
  totalWeeks,
  trackClass,
  fillClass,
}: {
  startWeek: number;
  durationWeeks: number;
  progress: number;
  totalWeeks: number;
  trackClass: string;
  fillClass: string;
}) {
  const left = (startWeek / totalWeeks) * 100;
  const width = Math.max((durationWeeks / totalWeeks) * 100, 0.6);
  return (
    <div
      className={`absolute h-2.5 rounded-full overflow-hidden shadow-sm ${trackClass}`}
      style={{ left: `${left}%`, width: `${width}%` }}
      title={`Semana ${startWeek} · ${durationWeeks} sem · ${progress}%`}
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r ${fillClass}`}
        style={{ width: `${Math.min(progress, 100)}%` }}
      />
    </div>
  );
}

type Segment = { label: string | null; phases: PhaseWithActivities[] };

// A groupLabel marks the first phase of a new sub-project — split the flat
// phase list there so each sub-project renders as its own visually separate
// block instead of blending into the next one's phases.
function buildSegments(phases: PhaseWithActivities[]): Segment[] {
  const segments: Segment[] = [];
  for (const phase of phases) {
    if (phase.groupLabel || segments.length === 0) {
      segments.push({ label: phase.groupLabel ?? null, phases: [] });
    }
    segments[segments.length - 1].phases.push(phase);
  }
  return segments;
}

const GROUP_ACCENTS = [
  { text: "text-indigo-600", border: "border-indigo-200", bg: "bg-indigo-50/40" },
  { text: "text-teal-600", border: "border-teal-200", bg: "bg-teal-50/40" },
  { text: "text-purple-600", border: "border-purple-200", bg: "bg-purple-50/40" },
  { text: "text-pink-600", border: "border-pink-200", bg: "bg-pink-50/40" },
  { text: "text-sky-600", border: "border-sky-200", bg: "bg-sky-50/40" },
];

export function Gantt({
  phases,
  totalWeeks,
  currentWeek,
}: {
  phases: PhaseWithActivities[];
  totalWeeks: number;
  currentWeek?: number | null;
}) {
  const segments = buildSegments(phases);
  const weeks = Math.max(totalWeeks, 1);
  const ticks = Array.from({ length: weeks + 1 }, (_, i) => i);
  const showCurrentWeek =
    currentWeek != null && currentWeek >= 0 && currentWeek <= weeks;
  const currentWeekLeft = showCurrentWeek
    ? `calc(220px + (100% - 220px) * ${currentWeek! / weeks})`
    : undefined;

  return (
    <div className="overflow-x-auto overflow-y-visible pt-4">
      <div style={{ minWidth: Math.max(weeks * 26 + 220, 600) }} className="relative">
        {showCurrentWeek && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10 pointer-events-none"
            style={{ left: currentWeekLeft }}
          >
            <span className="absolute -top-4 -translate-x-1/2 text-[9px] font-semibold text-amber-500 whitespace-nowrap">
              Hoy · W{Math.round(currentWeek!)}
            </span>
          </div>
        )}

        <div className="flex text-[10px] text-slate-400 border-b border-slate-100 pb-1 mb-2">
          <div style={{ width: 220 }} />
          <div className="relative flex-1 h-4">
            {ticks
              .filter((w) => w % Math.max(Math.round(weeks / 20), 1) === 0 || w === weeks)
              .map((w) => (
                <div
                  key={w}
                  className="absolute -translate-x-1/2 font-medium"
                  style={{ left: `${(w / weeks) * 100}%` }}
                >
                  W{w}
                </div>
              ))}
          </div>
        </div>

        {segments.map((segment, si) => {
          const accent = GROUP_ACCENTS[si % GROUP_ACCENTS.length];
          const body = segment.phases.map((phase, i) => (
            <div
              key={phase.id}
              className="mb-3 pl-2 border-l-4 rounded-sm"
              style={{
                borderColor: ["#6366f1", "#0d9488", "#7c3aed", "#db2777", "#0284c7"][i % 5],
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-1">
                <span style={{ width: 212 }}>{phase.name}</span>
                <span className="text-slate-400 font-normal">
                  {phaseProgress(phase, "actualProgress", currentWeek ?? null).toFixed(0)}% real vs{" "}
                  {phaseProgress(phase, "plannedProgress", currentWeek ?? null).toFixed(0)}% plan
                </span>
              </div>
              {phase.activities.map((a, idx) => (
                <div
                  key={a.id}
                  className={`flex items-center mb-1 rounded ${idx % 2 === 0 ? "bg-slate-50/60" : ""}`}
                >
                  <div className="pr-2 text-xs text-slate-600 truncate py-1" style={{ width: 212 }}>
                    {a.name}
                  </div>
                  <div className="relative flex-1 h-6">
                    <div className="absolute inset-0 flex flex-col justify-center gap-0.5 px-0">
                      <Bar
                        startWeek={a.plannedStartWeek}
                        durationWeeks={a.plannedDurationWeeks}
                        progress={stepProgress(currentWeek ?? null, a.plannedStartWeek, a.plannedDurationWeeks)}
                        totalWeeks={weeks}
                        trackClass="bg-blue-100"
                        fillClass="from-blue-400 to-blue-500"
                      />
                      {a.actualStartWeek != null && a.actualDurationWeeks != null && (
                        <Bar
                          startWeek={a.actualStartWeek}
                          durationWeeks={a.actualDurationWeeks}
                          progress={stepProgress(currentWeek ?? null, a.actualStartWeek, a.actualDurationWeeks)}
                          totalWeeks={weeks}
                          trackClass="bg-emerald-100"
                          fillClass="from-emerald-400 to-emerald-600"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {phase.activities.length === 0 && (
                <div className="text-xs text-slate-400 pl-1">Sin actividades.</div>
              )}
            </div>
          ));

          if (segment.label == null) {
            return <div key={si}>{body}</div>;
          }

          const segmentProgress = projectProgress(
            segment.phases.flatMap((p) => p.activities),
            "actualProgress",
            currentWeek ?? null
          );

          return (
            <div
              key={si}
              className={`mb-6 rounded-xl border-2 ${accent.border} ${accent.bg} p-4 shadow-sm`}
            >
              <div
                className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${accent.text} mb-3 pb-2 border-b-2 ${accent.border}`}
              >
                <span>{segment.label}</span>
                <span className="font-semibold tabular-nums">{segmentProgress.toFixed(0)}%</span>
              </div>
              {body}
            </div>
          );
        })}

        <div className="flex gap-4 text-[11px] text-slate-500 mt-2">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-full bg-gradient-to-r from-blue-400 to-blue-500 inline-block" /> Planned
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 inline-block" /> Real
          </div>
        </div>
      </div>
    </div>
  );
}
