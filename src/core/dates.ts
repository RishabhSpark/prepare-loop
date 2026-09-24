/**
 * Calendar-date helpers. A calendar date is a `YYYY-MM-DD` string interpreted in the
 * user's own time zone; all arithmetic is done on the date itself, never on instants,
 * so daylight-saving changes can't shift a day.
 */

export type ISODate = string;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isISODate(value: string): boolean {
  const m = ISO_DATE_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
}

function toUtcMs(date: ISODate): number {
  if (!isISODate(date)) throw new Error(`Invalid date: ${date}`);
  return Date.parse(`${date}T00:00:00Z`);
}

function fromUtcMs(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date it is in `timeZone` at instant `now`. */
export function todayFor(timeZone: string, now: Date): ISODate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUtcMs(toUtcMs(date) + days * MS_PER_DAY);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: ISODate): number {
  return new Date(toUtcMs(date)).getUTCDay();
}

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/**
 * Resolves what a user typed for a date — `today`, `tomorrow`, `yesterday`, `mon`…`sun`
 * (the next such day, never today), `+3d` / `-2d` / `+1w`, or `YYYY-MM-DD` — relative to
 * `today`. Returns null if it isn't one of those or isn't a real date.
 */
export function resolveDate(input: string, today: ISODate): ISODate | null {
  const value = input.trim().toLowerCase();
  if (value === "today") return today;
  if (value === "tomorrow") return addDays(today, 1);
  if (value === "yesterday") return addDays(today, -1);
  const weekday = WEEKDAYS.indexOf(value);
  if (weekday !== -1) {
    const ahead = (weekday - weekdayOf(today) + 7) % 7 || 7;
    return addDays(today, ahead);
  }
  const relative = /^([+-])(\d{1,4})([dw])$/.exec(value);
  if (relative) {
    const n = Number(relative[2]) * (relative[3] === "w" ? 7 : 1);
    return addDays(today, relative[1] === "-" ? -n : n);
  }
  return isISODate(value) ? value : null;
}
