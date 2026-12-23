import { Leave } from '../models/leave.model';
import { User } from '../models/user.model';
import { findClashes } from './clashes';

describe('findClashes', () => {
  const user = (id: number, module: string): User => ({ id, name: `User ${id}`, role: '', location: '', module });
  const leave = (userId: number, leaveDate: string): Leave => ({ userId, leaveDate, type: 'P' });
  const users = [user(1, 'Sales'), user(2, 'Sales'), user(3, 'Sales'), user(4, 'Finance'), ...[5, 6, 7, 8, 9].map(id => user(id, 'Dispatch'))];
  const days = ['2026-12-29', '2026-12-30'];

  it('warns on the days when half of the sub-team or more would be away', () => {
    expect(findClashes(users[0], users, [leave(2, '2026-12-30')], days))
      .toEqual([{ date: '2026-12-30', away: ['User 2'], left: 1, total: 3 }]);
  });

  it('ignores the own leave, other sub-teams and a few people away in a large one', () => {
    expect(findClashes(users[0], users, [leave(1, '2026-12-30'), leave(4, '2026-12-30')], days)).toEqual([]);
    expect(findClashes(users[4], users, [leave(6, '2026-12-30')], days)).toEqual([]); // 2 of 5
  });

  it('does not warn someone who is a whole sub-team alone', () => {
    expect(findClashes(users[3], users, [], days)).toEqual([]);
  });
});
