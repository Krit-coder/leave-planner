import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { addDays, toIsoDate } from '../../utils/date';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let api: jasmine.SpyObj<LeaveApiService>;

  beforeEach(() => {
    api = jasmine.createSpyObj('LeaveApiService', ['getUsers', 'getLeaves']);
    api.getUsers.and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [{ provide: LeaveApiService, useValue: api }]
    });
  });

  it('puts each leave in the right column', () => {
    const inDays = (days: number) => ({ userId: 2, leaveDate: toIsoDate(addDays(new Date(), days)), type: 'P' as const });
    api.getLeaves.and.returnValue(of([inDays(0), inDays(7), inDays(8)]));
    const component = TestBed.createComponent(DashboardComponent).componentInstance;

    component.ngOnInit();

    expect(component.todayLeaves.length).toBe(1);
    expect(component.nextWeekLeaves.length).toBe(1);
    expect(component.nextMonthLeaves.length).toBe(2);
  });

  it('stops loading and says so when the server is down', () => {
    api.getLeaves.and.returnValue(throwError(() => new Error()));
    const component = TestBed.createComponent(DashboardComponent).componentInstance;

    component.ngOnInit();

    expect(component.loading).toBeFalse();
    expect(component.error).toContain('Could not load');
  });
});
