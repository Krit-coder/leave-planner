import { LeaveType } from '../models/leave.model';
import { User } from '../models/user.model';

export interface Absence {
  user: User;
  type: LeaveType;
}

/** Who is away and who is in, for one group of people on one day. */
export interface DaySummary {
  off: Absence[];      // away the whole day
  halfDay: Absence[];  // in for half of the day
  available: User[];   // in the whole day
  level: 'none' | 'low' | 'medium' | 'high';
}

const MEDIUM_FROM = 0.3; // 30% of the people away
export const HIGH_FROM = 0.5;   // half of the people away

export function summarizeDay(users: User[], leaveOf: (user: User) => LeaveType | undefined): DaySummary {
  const summary: DaySummary = { off: [], halfDay: [], available: [], level: 'none' };

  for (const user of users) {
    const type = leaveOf(user);
    if (!type) {
      summary.available.push(user);
    } else if (type === '1HF' || type === '2HF') {
      summary.halfDay.push({ user, type });
    } else {
      summary.off.push({ user, type });
    }
  }

  // Half days count as half a person here only, never in the numbers people see
  const awayShare = (summary.off.length + summary.halfDay.length * 0.5) / (users.length || 1);
  if (awayShare >= HIGH_FROM) {
    summary.level = 'high';
  } else if (awayShare >= MEDIUM_FROM) {
    summary.level = 'medium';
  } else if (awayShare > 0) {
    summary.level = 'low';
  }
  return summary;
}

/** "2 off, 1 half day" or "Everyone in". */
export function describeDay(day: DaySummary): string {
  const parts: string[] = [];
  if (day.off.length) {
    parts.push(`${day.off.length} off`);
  }
  if (day.halfDay.length) {
    parts.push(`${day.halfDay.length} half day${day.halfDay.length > 1 ? 's' : ''}`);
  }
  return parts.join(', ') || 'Everyone in';
}

export interface TeamAvailability {
  name: string;
  total: number;
  off: number;
  halfDay: number;
  available: number;
}

/** The same day split by sub-team, sorted by name. */
export function bySubTeam(summary: DaySummary): TeamAvailability[] {
  const teams = new Map<string, TeamAvailability>();

  const count = (user: User, field: 'off' | 'halfDay' | 'available') => {
    const name = user.module || 'No sub-team';
    const team = teams.get(name) ?? { name, total: 0, off: 0, halfDay: 0, available: 0 };
    team[field]++;
    team.total++;
    teams.set(name, team);
  };

  summary.off.forEach(a => count(a.user, 'off'));
  summary.halfDay.forEach(a => count(a.user, 'halfDay'));
  summary.available.forEach(u => count(u, 'available'));

  return [...teams.values()].sort((a, b) => a.name.localeCompare(b.name));
}
