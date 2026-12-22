import { LeaveType } from '../models/leave.model';
import { User } from '../models/user.model';
import { bySubTeam, summarizeDay } from './availability';

describe('availability', () => {
  const user = (id: number, module: string): User => ({ id, name: `User ${id}`, role: '', location: '', module });
  const team = [user(1, 'Sales'), user(2, 'Sales'), user(3, 'Dispatch'), user(4, 'Dispatch')];
  const summarize = (leaves: Record<number, LeaveType>) => summarizeDay(team, u => leaves[u.id]);

  it('keeps full days, half days and available people apart', () => {
    const day = summarize({ 1: 'P', 2: '1HF', 3: 'U' });

    expect(day.off.map(a => a.user.id)).toEqual([1, 3]);
    expect(day.halfDay.map(a => a.user.id)).toEqual([2]);
    expect(day.available.map(u => u.id)).toEqual([4]);
  });

  it('raises the level as more people are away', () => {
    expect(summarize({}).level).toBe('none');
    expect(summarize({ 1: 'P' }).level).toBe('low');               // 25%
    expect(summarize({ 1: 'P', 2: '2HF' }).level).toBe('medium');  // 37.5%
    expect(summarize({ 1: 'P', 2: 'P' }).level).toBe('high');      // 50%
    expect(summarizeDay([], () => undefined).level).toBe('none');
  });

  it('splits a day by sub-team', () => {
    expect(bySubTeam(summarize({ 1: 'P', 2: '1HF' }))).toEqual([
      { name: 'Dispatch', total: 2, off: 0, halfDay: 0, available: 2 },
      { name: 'Sales', total: 2, off: 1, halfDay: 1, available: 0 }
    ]);
  });
});
