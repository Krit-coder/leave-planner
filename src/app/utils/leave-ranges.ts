import { Leave, LeaveType } from '../models/leave.model';
import { addDays, parseIsoDate, toIsoDate, workingDayFrom } from './date';

export interface LeaveRange {
  userId: number;
  type: LeaveType;
  from: string; // YYYY-MM-DD
  to: string;
  days: number; // working days
}

/**
 * Joins single leave days into ranges, so a week off is one line instead of five.
 * Friday and the next Monday belong together, because nobody works in between.
 * Half days always stay on their own.
 */
export function toRanges(leaves: Leave[], holidays: ReadonlyMap<string, string>): LeaveRange[] {
  const sorted = [...leaves].sort((a, b) => a.userId - b.userId || a.leaveDate.localeCompare(b.leaveDate));
  const ranges: LeaveRange[] = [];

  for (const leave of sorted) {
    const last = ranges.at(-1);
    const continues = last
      && last.userId === leave.userId
      && last.type === leave.type
      && (leave.type === 'P' || leave.type === 'U')
      && toIsoDate(workingDayFrom(addDays(parseIsoDate(last.to), 1), holidays)) === leave.leaveDate;

    if (continues) {
      last.to = leave.leaveDate;
      last.days++;
    } else {
      ranges.push({ userId: leave.userId, type: leave.type, from: leave.leaveDate, to: leave.leaveDate, days: 1 });
    }
  }
  return ranges.sort((a, b) => a.from.localeCompare(b.from));
}
