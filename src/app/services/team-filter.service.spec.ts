import { TeamFilterService } from './team-filter.service';

describe('TeamFilterService', () => {
  const user = (id: number, role: string, location: string, module: string) => ({ id, name: `User ${id}`, role, location, module });

  it('combines the filters, says them in words and clears them', () => {
    const filter = new TeamFilterService();
    filter.users.set([
      user(1, 'Developer', 'Pune', 'Sales'), user(2, 'Tester', 'Pune', 'Sales'), user(3, 'Developer', 'Mumbai', 'Dispatch')
    ]);
    const shown = () => filter.shown().map(u => u.id);

    expect(shown()).toEqual([1, 2, 3]);
    expect(filter.text()).toBe('');

    filter.toggleTeam('Dispatch');
    expect(shown()).toEqual([1, 2]);
    filter.role.set('Developer');
    expect(shown()).toEqual([1]);
    expect(filter.text()).toBe('Developer, Sales');

    filter.clear();
    expect(shown()).toEqual([1, 2, 3]);
    expect(filter.active()).toBe(false);
  });
});
