import { Leave, LeaveType } from '../models/leave.model';
import { toRanges } from './leave-ranges';

describe('toRanges', () => {
  const holidays = new Map([['2026-12-25', 'Christmas']]);
  const leave = (userId: number, leaveDate: string, type: LeaveType): Leave => ({ userId, leaveDate, type });

  it('joins days across a holiday and a weekend', () => {
    expect(toRanges([leave(1, '2026-12-28', 'P'), leave(1, '2026-12-24', 'P')], holidays))
      .toEqual([{ userId: 1, type: 'P', from: '2026-12-24', to: '2026-12-28', days: 2 }]);
  });

  it('keeps gaps, other types, other people and half days apart', () => {
    const ranges = toRanges([
      leave(1, '2026-12-21', 'P'), leave(1, '2026-12-23', 'P'), // the 22nd is missing
      leave(1, '2026-12-24', 'U'),
      leave(2, '2026-12-22', '1HF'), leave(2, '2026-12-23', '1HF')
    ], holidays);

    expect(ranges.length).toBe(5);
    expect(ranges.every(r => r.days === 1)).toBe(true);
  });
});
