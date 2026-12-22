import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { AuthService } from '../../services/auth.service';
import { LeavePlannerComponent } from './leave-planner.component';

describe('LeavePlannerComponent', () => {
  let fixture: ComponentFixture<LeavePlannerComponent>;
  let component: LeavePlannerComponent;
  let api: jasmine.SpyObj<LeaveApiService>;

  beforeEach(async () => {
    jasmine.clock().install().mockDate(new Date(2026, 11, 22));

    api = jasmine.createSpyObj('LeaveApiService', ['getUsers', 'getLeaves', 'getHolidays', 'setLeave', 'removeLeave']);
    api.getUsers.and.returnValue(of([
      { id: 2, name: 'Arjun', role: 'Developer', location: 'Mumbai', module: 'Sales' },
      { id: 3, name: 'Kavya', role: 'Tester', location: 'Pune', module: 'Sales' }
    ]));
    api.getLeaves.and.returnValue(of([{ userId: 2, leaveDate: '2026-12-21', type: 'U' }]));
    api.getHolidays.and.returnValue(of([{ date: '2026-12-25', name: 'Christmas' }]));
    api.setLeave.and.callFake((userId, leaveDate, type) => of({ userId, leaveDate, type }));
    api.removeLeave.and.returnValue(of(undefined));

    const auth = { canEdit: (id: number) => id === 2, isGuest: () => false };
    TestBed.configureTestingModule({
      imports: [LeavePlannerComponent],
      providers: [{ provide: LeaveApiService, useValue: api }, { provide: AuthService, useValue: auth }]
    });
    fixture = TestBed.createComponent(LeavePlannerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    jasmine.clock().tick(1);
    fixture.detectChanges();
  });

  afterEach(() => jasmine.clock().uninstall());

  it('loads the right month when one is picked from the dropdown, then moves to the next', () => {
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('.month-select');
    select.selectedIndex = 5;
    select.dispatchEvent(new Event('change'));
    expect(api.getLeaves).toHaveBeenCalledWith('2026-06-01', '2026-06-30');

    component.changeMonth(1);
    expect(api.getLeaves).toHaveBeenCalledWith('2026-07-01', '2026-07-31');
  });

  it('moves from December to January of the next year', () => {
    component.changeMonth(1);
    expect(api.getLeaves).toHaveBeenCalledWith('2027-01-01', '2027-01-31');
    expect(component.currentYear).toBe(2027);
  });

  it('adds a leave, and removes it after the last type', () => {
    component.onCellClick(2, 22);
    expect(api.setLeave).toHaveBeenCalledWith(2, '2026-12-22', 'P');
    expect(component.getLeave(2, 22)).toBe('P');

    component.onCellClick(2, 21); // was unplanned, the last type
    expect(api.removeLeave).toHaveBeenCalledWith(2, '2026-12-21');
    expect(component.getLeave(2, 21)).toBeUndefined();
  });

  it('does not save weekends, holidays or other people', () => {
    component.onCellClick(2, 26); // Saturday
    component.onCellClick(2, 25); // holiday
    expect(component.error).toBe('');
    component.onCellClick(3, 22);
    expect(component.error).toContain('your own calendar');
    expect(api.setLeave).not.toHaveBeenCalled();
  });

  it('shows the reason when the server refuses', () => {
    api.setLeave.and.returnValue(throwError(() => ({ error: { detail: 'Nope' } })));
    component.onCellClick(2, 22);
    expect(component.error).toBe('Nope');
    expect(component.getLeave(2, 22)).toBeUndefined();
  });

  it('counts who is off each working day and follows edits and filters', () => {
    const button = (label: string) =>
      (fixture.nativeElement.querySelector(`.count-btn[aria-label^="${label}"]`) as HTMLElement | null)?.innerText.trim();

    expect(button('Mon 21:')).toBe('1 off');
    expect(button('Tue 22:')).toBe('0 off');
    expect(component.summaries.has(25)).toBeFalse(); // holiday
    expect(component.summaries.has(26)).toBeFalse(); // Saturday

    component.onCellClick(2, 22);
    fixture.detectChanges();
    expect(button('Tue 22:')).toBe('1 off');

    component.selectedRole = 'Tester'; // hides Arjun, who is the one off
    component.applyFilters();
    fixture.detectChanges();
    expect(button('Tue 22:')).toBe('0 off');
  });

  it('opens the day details and closes them again', () => {
    fixture.nativeElement.querySelector('.count-btn[aria-label^="Mon 21:"]').click();
    fixture.detectChanges();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('dialog');
    expect(dialog.open).toBeTrue();
    expect(dialog.innerText).toContain('1 of 2 available');

    component.changeMonth(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
  });

  it('shows no count when the month could not be loaded', () => {
    api.getLeaves.and.returnValue(throwError(() => new Error()));
    component.changeMonth(1);
    expect(component.summaries.size).toBe(0);
  });
});
