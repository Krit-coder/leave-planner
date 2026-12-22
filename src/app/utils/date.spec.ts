import { addDays, toIsoDate } from './date';

describe('date utils', () => {
  it('uses the local date, also just after midnight', () => {
    expect(toIsoDate(new Date(2026, 11, 23, 0, 30))).toBe('2026-12-23');
    expect(toIsoDate(new Date(2026, 11, 23, 23, 30))).toBe('2026-12-23');
  });

  it('adds days across a year end', () => {
    expect(toIsoDate(addDays(new Date(2026, 11, 30), 3))).toBe('2027-01-02');
  });
});
