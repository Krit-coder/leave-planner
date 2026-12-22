/** YYYY-MM-DD in the user's own time zone. toISOString() would use UTC, which is yesterday in India until 5:30 AM. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** new Date('2026-12-22') would be read as UTC, so build the local date from its parts. */
export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isWeekend(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6;
}

/** The date itself if people work that day, otherwise the next day they do. */
export function workingDayFrom(date: Date, holidays: ReadonlyMap<string, string>): Date {
  let day = date;
  while (isWeekend(day) || holidays.has(toIsoDate(day))) {
    day = addDays(day, 1);
  }
  return day;
}
