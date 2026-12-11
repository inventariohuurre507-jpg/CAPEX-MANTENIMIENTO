// Module 6: Delay & budget KPIs — pure aggregation helpers, no DB access.
// Kept separate from lib/calc.ts so the KPI module never touches other
// modules' shared helpers.

export interface DelaySample {
  delayDays: number | null;
}

export interface DelayStats {
  avgDelayDays: number | null;
  avgDelayWhenLate: number | null;
  pctDelayed: number | null;
  knownCount: number;
  delayedCount: number;
}

/** Aggregate delay stats over any set of items exposing `delayDays` (+ = late). */
export function delayStats(samples: DelaySample[]): DelayStats {
  const known = samples.filter((s): s is { delayDays: number } => s.delayDays != null);
  const delayed = known.filter((s) => s.delayDays > 0);
  const avgDelayDays =
    known.length === 0 ? null : known.reduce((sum, s) => sum + s.delayDays, 0) / known.length;
  const avgDelayWhenLate =
    delayed.length === 0 ? null : delayed.reduce((sum, s) => sum + s.delayDays, 0) / delayed.length;
  const pctDelayed = known.length === 0 ? null : (delayed.length / known.length) * 100;
  return { avgDelayDays, avgDelayWhenLate, pctDelayed, knownCount: known.length, delayedCount: delayed.length };
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Rows with a positive delay, worst first, capped at `n`. */
export function topByDelay<T extends { delayDays: number | null }>(rows: T[], n: number): T[] {
  return rows
    .filter((r) => r.delayDays != null && (r.delayDays as number) > 0)
    .sort((a, b) => (b.delayDays as number) - (a.delayDays as number))
    .slice(0, n);
}

/** Avg % premium paid for foreign-sourced providers vs. their local equivalent. */
export function foreignMarkupPct(
  providers: { actualCost: number; isForeignManufacture: boolean; localEquivalentCost: number | null }[]
): number | null {
  const withEquivalent = providers.filter(
    (p) => p.isForeignManufacture && p.localEquivalentCost != null && p.localEquivalentCost > 0
  );
  if (withEquivalent.length === 0) return null;
  return average(
    withEquivalent.map((p) => ((p.actualCost - p.localEquivalentCost!) / p.localEquivalentCost!) * 100)
  );
}
