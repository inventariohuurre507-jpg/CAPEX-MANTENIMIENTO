import { differenceInCalendarDays, differenceInCalendarWeeks } from "date-fns";
import type { CapexActivity, CapexPhase, CapitalEntry, MaintenanceActivity } from "@prisma/client";

/** Week-relative bar end (exclusive), or null if the series has no data. */
export function plannedEndWeek(activities: CapexActivity[]): number | null {
  if (activities.length === 0) return null;
  return Math.max(...activities.map((a) => a.plannedStartWeek + a.plannedDurationWeeks));
}

export function actualEndWeek(activities: CapexActivity[]): number | null {
  const withActual = activities.filter(
    (a) => a.actualStartWeek != null && a.actualDurationWeeks != null
  );
  if (withActual.length === 0) return null;
  return Math.max(...withActual.map((a) => a.actualStartWeek! + a.actualDurationWeeks!));
}

/**
 * Live progress (0-100) of one activity as of currentWeek. Ignores the
 * stored plannedProgress/actualProgress columns, which are only snapshots
 * taken the last time the activity was created/edited and go stale as
 * calendar weeks pass without an edit.
 */
function liveActivityProgress(
  a: CapexActivity,
  series: "plannedProgress" | "actualProgress",
  currentWeek: number | null
): number {
  return series === "plannedProgress"
    ? stepProgress(currentWeek, a.plannedStartWeek, a.plannedDurationWeeks)
    : stepProgress(currentWeek, a.actualStartWeek, a.actualDurationWeeks);
}

/** Simple average live progress (0-100) across activities — every activity counts equally. */
export function averageProgress(
  activities: CapexActivity[],
  series: "plannedProgress" | "actualProgress",
  currentWeek: number | null
): number {
  if (activities.length === 0) return 0;
  const total = activities.reduce((sum, a) => sum + liveActivityProgress(a, series, currentWeek), 0);
  return total / activities.length;
}

export function phaseProgress(
  phase: CapexPhase & { activities: CapexActivity[] },
  series: "plannedProgress" | "actualProgress" = "actualProgress",
  currentWeek: number | null = null
): number {
  return averageProgress(phase.activities, series, currentWeek);
}

export function projectProgress(
  activities: CapexActivity[],
  series: "plannedProgress" | "actualProgress" = "actualProgress",
  currentWeek: number | null = null
): number {
  return averageProgress(activities, series, currentWeek);
}

function findCurrentStagePhase(
  phases: (CapexPhase & { activities: CapexActivity[] })[],
  currentWeek: number | null
): (CapexPhase & { activities: CapexActivity[] }) | null {
  if (phases.length === 0) return null;
  const sorted = [...phases].sort((a, b) => a.order - b.order);
  let stage = sorted[0];
  for (const phase of sorted) {
    if (phaseProgress(phase, "actualProgress", currentWeek) > 0) stage = phase;
  }
  return stage;
}

/** Current stage = furthest-along phase (by order) that has any actual progress. */
export function currentStage(
  phases: (CapexPhase & { activities: CapexActivity[] })[],
  currentWeek: number | null = null
): string | null {
  return findCurrentStagePhase(phases, currentWeek)?.name ?? null;
}

/** Week the current stage is expected to finish (real end week if known, else planned). */
export function currentStageEndWeek(
  phases: (CapexPhase & { activities: CapexActivity[] })[],
  currentWeek: number | null = null
): number | null {
  const stage = findCurrentStagePhase(phases, currentWeek);
  if (!stage) return null;
  return actualEndWeek(stage.activities) ?? plannedEndWeek(stage.activities);
}

/**
 * Progress (0-100) of a step as of the current week, linear between its start
 * week and start+duration. 0 before it starts, 100 once its duration elapses.
 */
export function stepProgress(
  currentWeek: number | null,
  startWeek: number | null,
  durationWeeks: number | null
): number {
  if (currentWeek == null || startWeek == null || durationWeeks == null || durationWeeks <= 0) {
    return 0;
  }
  if (currentWeek <= startWeek) return 0;
  const endWeek = startWeek + durationWeeks;
  if (currentWeek >= endWeek) return 100;
  return Math.round(((currentWeek - startWeek) / durationWeeks) * 100);
}

const DAY_MS = 24 * 60 * 60 * 1000;

// CAPEX "week N" is the ISO calendar week of the project's capexYear — the
// same number the business already writes on schedules and POs (W39, W40...)
// — not an offset from each project's own kickoff date. A per-project offset
// made the "today" marker (and every W-label) silently depend on exactly when
// that project's startDate was set, so it never agreed with what week it
// actually is in the real world. Anchored at the Monday of ISO week 1 of
// capexYear (the Monday on/before the year's first Thursday, per the ISO
// 8601 week definition), then stepping 7 days at a time — so week 53+ or
// week <=0 roll cleanly into the next/previous year without special-casing.
// Pure UTC ms math (not date-fns' local-time helpers) so the server's local
// timezone never shifts which calendar day a week boundary lands on.
function isoWeek1MondayUtcMs(year: number): number {
  const jan4 = Date.UTC(year, 0, 4);
  const jan4Weekday = new Date(jan4).getUTCDay(); // 0=Sun..6=Sat
  const isoWeekday = jan4Weekday === 0 ? 7 : jan4Weekday; // 1=Mon..7=Sun
  return jan4 - (isoWeekday - 1) * DAY_MS;
}

/** Friday of ISO week `week` of `year` (weeks before/after year roll over naturally). */
export function weekToDate(year: number, week: number): Date {
  const mondayOfWeek = isoWeek1MondayUtcMs(year) + (week - 1) * 7 * DAY_MS;
  return new Date(mondayOfWeek + 4 * DAY_MS);
}

/** Current ISO week of `year` (fractional, continues past year-end/start). */
export function currentWeekNumber(year: number): number {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = (today - isoWeek1MondayUtcMs(year)) / DAY_MS;
  return 1 + diffDays / 7;
}

/**
 * A plain "week N" is continuous from capexYear's week 1, so an activity
 * landing in the following calendar year has to be entered as N > 52/53 —
 * not obvious when you're just typing the real-world week number (e.g. "4"
 * for week 4 of next year). This converts the natural (year, isoWeek) pair
 * someone actually types into the continuous week stored in the DB.
 */
export function isoYearWeekToContinuousWeek(capexYear: number, year: number, isoWeek: number): number {
  const diffWeeks = (isoWeek1MondayUtcMs(year) - isoWeek1MondayUtcMs(capexYear)) / (7 * DAY_MS);
  return isoWeek + diffWeeks;
}

/** Inverse of isoYearWeekToContinuousWeek — for showing a stored continuous week back as (year, isoWeek). */
export function continuousWeekToIsoYearWeek(
  capexYear: number,
  continuousWeek: number
): { year: number; isoWeek: number } {
  const friday = weekToDate(capexYear, continuousWeek).getTime();
  const monday = friday - 4 * DAY_MS;
  const thursday = friday - 1 * DAY_MS; // always falls in the ISO week-year
  const year = new Date(thursday).getUTCFullYear();
  const diffWeeks = (monday - isoWeek1MondayUtcMs(year)) / (7 * DAY_MS);
  return { year, isoWeek: Math.round(diffWeeks + 1) };
}

export function capitalTotals(entries: CapitalEntry[]) {
  const budgetUsd = entries
    .filter((e) => Number(e.amountUsd) > 0)
    .reduce((sum, e) => sum + Number(e.amountUsd), 0);
  const actualExpenseUsd = entries
    .filter((e) => Number(e.amountUsd) < 0)
    .reduce((sum, e) => sum + Math.abs(Number(e.amountUsd)), 0);
  const executionPct = budgetUsd === 0 ? 0 : (actualExpenseUsd / budgetUsd) * 100;
  return { budgetUsd, actualExpenseUsd, executionPct };
}

/** Positive = delay (actual later than planned), negative = advance. */
export function advanceDelayDays(plannedEnd: Date | null, actualEnd: Date | null): number | null {
  if (!plannedEnd || !actualEnd) return null;
  return differenceInCalendarDays(actualEnd, plannedEnd);
}

/**
 * Live progress (0-100) of a maintenance activity as of `today`. Ignores the
 * stored `progress` column (a stale manual snapshot). Anchored on the REAL
 * dates, not the planned ones, and interpolated against `today` rather than
 * snapped to a fixed value — same philosophy as CAPEX's stepProgress. Uses
 * calendar DAYS, not weeks: maintenance activities routinely span just a
 * handful of days, and measuring that in whole calendar weeks collapses to
 * a 0-week "duration", which read as "already done" and snapped to 100%
 * even for a multi-day task still in progress.
 *
 * No actualStart at all: hasn't really begun, regardless of what the plan
 * says — 0%, even if the planned end date already passed.
 *
 * actualStart + actualEnd both set: actualEnd is the real (possibly revised,
 * possibly future) target finish date, not a flag meaning "already done" —
 * it only reaches 100% once `today` actually gets there, same as CAPEX's
 * actualStartWeek+actualDurationWeeks can describe work still in flight.
 *
 * actualStart set, no actualEnd yet: genuinely in progress with no real end
 * estimate, so fall back to the planned duration anchored at the real start,
 * capped at 99% until someone actually records a real end.
 */
export function maintenanceActivityProgress(
  a: MaintenanceActivity,
  today: Date = new Date()
): number {
  if (!a.actualStart) return 0;

  if (a.actualEnd) {
    if (today <= a.actualStart) return 0;
    if (today >= a.actualEnd) return 100;
    const totalDays = differenceInCalendarDays(a.actualEnd, a.actualStart);
    if (totalDays <= 0) return 100;
    const elapsedDays = differenceInCalendarDays(today, a.actualStart);
    return Math.round((elapsedDays / totalDays) * 100);
  }

  if (!a.plannedEnd || today >= a.plannedEnd) return 99;
  const totalDays = differenceInCalendarDays(a.plannedEnd, a.actualStart);
  if (totalDays <= 0) return 99;
  const elapsedDays = differenceInCalendarDays(today, a.actualStart);
  return Math.min(99, Math.max(0, Math.round((elapsedDays / totalDays) * 100)));
}

/** Duration-weighted average live progress (0-100) across maintenance activities. */
export function maintenanceProgress(activities: MaintenanceActivity[]): number {
  if (activities.length === 0) return 0;
  let weightSum = 0;
  let total = 0;
  for (const a of activities) {
    const weight =
      a.plannedStart && a.plannedEnd
        ? Math.max(differenceInCalendarWeeks(a.plannedEnd, a.plannedStart), 1)
        : 1;
    weightSum += weight;
    total += maintenanceActivityProgress(a) * weight;
  }
  return weightSum === 0 ? 0 : total / weightSum;
}

export function maintenancePlannedEnd(activities: MaintenanceActivity[]): Date | null {
  const dates = activities.map((a) => a.plannedEnd).filter((d): d is Date => !!d);
  if (dates.length === 0) return null;
  return new Date(Math.max(...dates.map((d) => d.getTime())));
}

export function maintenanceActualEnd(activities: MaintenanceActivity[]): Date | null {
  const dates = activities.map((a) => a.actualEnd).filter((d): d is Date => !!d);
  if (dates.length === 0) return null;
  return new Date(Math.max(...dates.map((d) => d.getTime())));
}

/**
 * Worst per-activity slippage (days late) among activities that have
 * actually finished, or null if none have. Comparing the project's overall
 * plannedEnd (which keeps pushing out as long as any activity remains
 * unfinished) against its overall actualEnd (bounded by whatever's done so
 * far) always looks "on time" mid-project, even when a specific step
 * already finished late — so delay here is measured per activity instead.
 */
export function maintenanceWorstDelay(activities: MaintenanceActivity[]): number | null {
  let worst: number | null = null;
  for (const a of activities) {
    if (!a.plannedEnd || !a.actualEnd) continue;
    const delay = differenceInCalendarDays(a.actualEnd, a.plannedEnd);
    if (worst == null || delay > worst) worst = delay;
  }
  return worst;
}
