import { Leave } from '../models/leave.model';
import { User } from '../models/user.model';
import { HIGH_FROM } from './availability';

export interface Clash {
  date: string;     // YYYY-MM-DD
  away: string[];   // teammates who are already away
  left: number;     // people of the sub-team still in all day, if this leave is added
  total: number;    // size of the sub-team
}

/**
 * The days on which this person's leave would leave half of their sub-team or less.
 * Only days on which a teammate is already away count: being the whole sub-team is not a clash.
 */
export function findClashes(person: User, users: User[], leaves: Leave[], days: string[]): Clash[] {
  const team = users.filter(u => u.module === person.module);
  const teammates = team.filter(u => u.id !== person.id);

  return days.flatMap(date => {
    const awayIds = new Set(leaves.filter(l => l.leaveDate === date).map(l => l.userId));
    const away = teammates.filter(u => awayIds.has(u.id));
    const awayWithPerson = away.length + 1;

    return away.length && awayWithPerson / team.length >= HIGH_FROM
      ? [{ date, away: away.map(u => u.name), left: team.length - awayWithPerson, total: team.length }]
      : [];
  });
}
