import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { MemberStatsComponent } from './member-stats.component';

describe('MemberStatsComponent', () => {
  it('counts half days as 0.5 and loads the picked year', () => {
    const api = {
      getUsers: vi.fn(() => of([{ id: 2, name: 'Arjun', role: 'Developer', location: '', module: '' }])),
      getLeaves: vi.fn((_from: string, _to: string) => of([
        { userId: 2, leaveDate: '2027-01-04', type: 'P' },
        { userId: 2, leaveDate: '2027-01-05', type: '1HF' },
        { userId: 2, leaveDate: '2027-01-06', type: 'U' }
      ]))
    };
    TestBed.configureTestingModule({ providers: [{ provide: LeaveApiService, useValue: api }] });
    const component = TestBed.createComponent(MemberStatsComponent).componentInstance;

    component.year.set(2027);
    component.load();

    expect(api.getLeaves).toHaveBeenLastCalledWith('2027-01-01', '2027-12-31');
    expect(component.rows()[0]).toMatchObject({ planned: 1, unplanned: 1, halfDays: 1, total: 2.5 });
  });
});
