import { addDays, parseIsoDate, toIsoDate, workingDayFrom } from './date';

describe('date utils', () => {
  it('uses the local date, also just after midnight', () => {
    expect(toIsoDate(new Date(2026, 11, 23, 0, 30))).toBe('2026-12-23');
    expect(toIsoDate(new Date(2026, 11, 23, 23, 30))).toBe('2026-12-23');
  });

  it('adds days across a year end', () => {
    expect(toIsoDate(addDays(new Date(2026, 11, 30), 3))).toBe('2027-01-02');
  });

  it('reads a date as local, not UTC', () => {
    expect(parseIsoDate('2026-12-22').getDate()).toBe(22);
    expect(parseIsoDate('2026-12-22').getHours()).toBe(0);
  });

  it('skips weekends and holidays', () => {
    const holidays = new Map([['2026-12-25', 'Christmas']]);
    expect(toIsoDate(workingDayFrom(parseIsoDate('2026-12-24'), holidays))).toBe('2026-12-24');
    expect(toIsoDate(workingDayFrom(parseIsoDate('2026-12-25'), holidays))).toBe('2026-12-28');
  });
});
