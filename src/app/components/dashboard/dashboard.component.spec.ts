import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  const api = { getUsers: vi.fn(), getLeaves: vi.fn(), getHolidays: vi.fn() };

  /** Opens the dashboard as if it were the given day in December 2026. */
  async function open(day: number): Promise<HTMLElement> {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, day, 9) });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    return fixture.nativeElement;
  }
  const text = (element: Element | null) => element!.textContent!.replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    const user = (id: number, name: string) => ({ id, name, role: 'Developer', location: 'Pune', module: 'Sales' });
    api.getUsers.mockReturnValue(of([user(1, 'Meera'), user(2, 'Arjun'), user(3, 'Kavya')]));
    api.getHolidays.mockReturnValue(of([{ date: '2026-12-25', name: 'Christmas' }]));
    api.getLeaves.mockReturnValue(of([
      { userId: 2, leaveDate: '2026-12-22', type: 'P' },
      { userId: 3, leaveDate: '2026-12-22', type: '1HF' },
      { userId: 1, leaveDate: '2026-12-24', type: 'P' },
      { userId: 1, leaveDate: '2026-12-28', type: 'P' },
      { userId: 2, leaveDate: '2026-12-28', type: 'P' }
    ]));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: LeaveApiService, useValue: api }] });
  });

  afterEach(() => vi.useRealTimers());

  it('shows who is in today and what comes up', async () => {
    const page = await open(22);

    expect(text(page.querySelector('h1'))).toBe('1 of 3 people are in all day');
    expect(text(page.querySelector('.board .in'))).toContain('Meera');
    expect(text(page.querySelector('.upcoming'))).toContain('Meera Thu 24 Dec to Mon 28 Dec, 2 days');
    expect(text(page.querySelector('.note'))).toContain('Mon 28 Dec (2 off)');
  });

  it('shows the next working day on a holiday', async () => {
    const page = await open(25);

    expect(text(page.querySelector('.day-line'))).toContain('Next working day: Monday 28 December');
    expect(text(page.querySelector('h1'))).toBe('1 of 3 people are in all day');
  });

  it('says so when the server is down', async () => {
    api.getLeaves.mockReturnValue(throwError(() => new Error()));
    const page = await open(22);

    expect(text(page.querySelector('.error-banner'))).toContain('Could not load');
    expect(page.querySelector('.loading')).toBeNull();
  });
});
