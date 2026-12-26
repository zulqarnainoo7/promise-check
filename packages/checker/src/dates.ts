const DAY_MS = 86_400_000;

/** Dates are handled as YYYY-MM-DD in UTC so a server's time zone can never move a deadline. */
export function parseDay(day: string): Date {
  const date = new Date(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()) || formatDay(date) !== day) {
    throw new RangeError(`Not a valid date: ${day}`);
  }
  return date;
}

export function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, count: number, businessOnly: boolean): string {
  const date = parseDay(day);
  let left = count;
  while (left > 0) {
    date.setTime(date.getTime() + DAY_MS);
    const isWeekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
    if (!businessOnly || !isWeekend) left -= 1;
  }
  return formatDay(date);
}

const readable = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** 2026-12-11 becomes "Dec 11, 2026", which nobody can read as 12 November. */
export function readableDay(day: string): string {
  return readable.format(parseDay(day));
}
