import { addDays, weekdayOf, type ISODate } from "./dates";

/** "YYYY-MM" for the month containing `date`. */
export function monthOf(date: ISODate): string {
  return date.slice(0, 7);
}

export function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/**
 * Weeks (Monday first) covering `month`, each a list of 7 dates; days outside the month
 * are included to fill the first and last weeks.
 */
export function monthGrid(month: string): ISODate[][] {
  const first = `${month}-01`;
  const offset = (weekdayOf(first) + 6) % 7; // days since Monday
  let day = addDays(first, -offset);
  const next = `${shiftMonth(month, 1)}-01`;
  const weeks: ISODate[][] = [];
  while (day < next) {
    const week: ISODate[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(day);
      day = addDays(day, 1);
    }
    weeks.push(week);
  }
  return weeks;
}
