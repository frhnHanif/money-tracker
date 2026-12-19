export const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

export type ResetDayOverrides = Record<string, number>; // key: "YYYY-MM", value: 1..31

export interface CycleRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  daysInPeriod: number;
  year: number;
  month: number;
  resetDay: number;           // effective start resetDay for (year, month)
  nextResetDay: number;       // effective start resetDay for next month
  isStartOverridden: boolean;
  isEndOverridden: boolean;
  isOverridden: boolean;
  isCalendarMonth: boolean;
  label: string;
  shortLabel: string;
}

const CYCLE_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatDateString(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function formatCycleKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

function clampDay(day: number): number {
  return Math.max(1, Math.min(31, Math.trunc(day) || 1));
}

/**
 * Validates and cleans a resetDayOverrides map.
 * - Keys must match "YYYY-MM"
 * - Values must be integers 1..31
 * - When defaultResetDay is provided, entries equal to defaultResetDay are omitted
 */
export function sanitizeResetDayOverrides(
  overrides: unknown,
  defaultResetDay?: number
): ResetDayOverrides {
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) {
    return {};
  }

  const safeDefault =
    defaultResetDay !== undefined ? clampDay(defaultResetDay) : undefined;
  const entries: [string, number][] = [];

  for (const [key, value] of Object.entries(overrides as Record<string, unknown>)) {
    if (!CYCLE_KEY_REGEX.test(key)) continue;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 31) {
      continue;
    }
    if (safeDefault !== undefined && value === safeDefault) continue;
    entries.push([key, value]);
  }

  entries.sort(([a], [b]) => a.localeCompare(b));
  const result: ResetDayOverrides = {};
  for (const [k, v] of entries) {
    result[k] = v;
  }
  return result;
}

/**
 * Returns a deterministic serialized string for React Query cache keys.
 */
export function serializeOverridesKey(overrides?: ResetDayOverrides | null): string {
  if (!overrides) return "[]";
  return JSON.stringify(
    Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b))
  );
}

/**
 * Returns the effective payday/cycle start day for a given (year, month).
 */
export function getEffectiveResetDay(
  year: number,
  month: number,
  defaultResetDay: number = 1,
  overrides?: ResetDayOverrides | null
): number {
  const safeDefault = clampDay(defaultResetDay);
  const key = formatCycleKey(year, month);
  const raw = overrides?.[key];
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 31) {
    return raw;
  }
  return safeDefault;
}

/**
 * Returns the date range for a given cycle (year, month), defaultResetDay, and optional per-month overrides.
 * - Start date is clamped effective resetDay of (year, month).
 * - End date is 1 day before clamped effective resetDay of the following month.
 * - Safe clamping handles shorter months (e.g. Feb, 30-day months).
 */
export function getCycleRange(
  year: number,
  month: number,
  defaultResetDay: number = 1,
  overrides?: ResetDayOverrides | null
): CycleRange {
  const safeDefault = clampDay(defaultResetDay);
  const startKey = formatCycleKey(year, month);
  const effectiveStart = getEffectiveResetDay(year, month, safeDefault, overrides);
  const isStartOverridden =
    overrides?.[startKey] !== undefined && effectiveStart !== safeDefault;

  // Start date in current month (clamped to max days of current month)
  const daysInCurrentMonth = new Date(year, month, 0).getDate();
  const startDay = Math.min(effectiveStart, daysInCurrentMonth);
  const startDate = formatDateString(year, month, startDay);

  // Next month calculation
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const nextKey = formatCycleKey(nextYear, nextMonth);
  const effectiveNext = getEffectiveResetDay(nextYear, nextMonth, safeDefault, overrides);
  const isEndOverridden =
    overrides?.[nextKey] !== undefined && effectiveNext !== safeDefault;

  const daysInNextMonth = new Date(nextYear, nextMonth, 0).getDate();
  const nextStartDay = Math.min(effectiveNext, daysInNextMonth);

  // End date is 1 day before the next cycle starts
  const endD = new Date(nextYear, nextMonth - 1, nextStartDay - 1);
  const endYear = endD.getFullYear();
  const endMonth = endD.getMonth() + 1;
  const endDay = endD.getDate();
  const endDate = formatDateString(endYear, endMonth, endDay);

  // Calculate days in period
  const startObj = new Date(year, month - 1, startDay);
  const diffMs = endD.getTime() - startObj.getTime();
  const daysInPeriod = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);

  const isCalendarMonth =
    startDay === 1 &&
    endYear === year &&
    endMonth === month &&
    endDay === daysInCurrentMonth;

  let label: string;
  let shortLabel: string;

  if (isCalendarMonth) {
    label = `${MONTHS[month - 1]} ${year}`;
    shortLabel = `${MONTHS_SHORT[month - 1]} ${year}`;
  } else {
    const startShortMonth = MONTHS_SHORT[month - 1];
    const endShortMonth = MONTHS_SHORT[endMonth - 1];
    label =
      year === endYear
        ? `${startDay} ${startShortMonth} – ${endDay} ${endShortMonth} ${endYear}`
        : `${startDay} ${startShortMonth} ${year} – ${endDay} ${endShortMonth} ${endYear}`;
    shortLabel = `${startDay} ${startShortMonth} – ${endDay} ${endShortMonth}`;
  }

  return {
    startDate,
    endDate,
    daysInPeriod,
    year,
    month,
    resetDay: effectiveStart,
    nextResetDay: effectiveNext,
    isStartOverridden,
    isEndOverridden,
    isOverridden: isStartOverridden || isEndOverridden,
    isCalendarMonth,
    label,
    shortLabel,
  };
}

/**
 * Returns which (year, month) cycle is active for a given date (defaults to today).
 * If today.getDate() >= clamped effective resetDay in this month:
 *   active cycle starts in this month (year, month).
 * If today.getDate() < clamped effective resetDay in this month:
 *   active cycle started in previous month (prevYear, prevMonth).
 */
export function getCurrentCycle(
  defaultResetDay: number = 1,
  now: Date = new Date(),
  overrides?: ResetDayOverrides | null
): { year: number; month: number } {
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const curDay = now.getDate();

  const effectiveResetDay = getEffectiveResetDay(
    curYear,
    curMonth,
    defaultResetDay,
    overrides
  );
  const daysInCurMonth = new Date(curYear, curMonth, 0).getDate();
  const clampedResetDay = Math.min(effectiveResetDay, daysInCurMonth);

  if (curDay >= clampedResetDay) {
    return { year: curYear, month: curMonth };
  } else {
    const prevMonth = curMonth === 1 ? 12 : curMonth - 1;
    const prevYear = curMonth === 1 ? curYear - 1 : curYear;
    return { year: prevYear, month: prevMonth };
  }
}
