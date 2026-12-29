import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { AuthService } from '../../services/auth.service';
import { TeamFilterService } from '../../services/team-filter.service';
import { stubDialog } from '../../testing/dialog';
import { LeavePlannerComponent } from './leave-planner.component';

describe('LeavePlannerComponent', () => {
  let fixture: ComponentFixture<LeavePlannerComponent>;
  let page: HTMLElement;

  const api = {
    getUsers: vi.fn(), getLeaves: vi.fn(), getHolidays: vi.fn(), setLeave: vi.fn(), removeLeave: vi.fn()
  };

  /** The cell of a person on a day of the month. */
  const cell = (name: string, day: number) =>
    [...page.querySelectorAll('tbody tr')].find(r => r.textContent!.includes(name))!.querySelectorAll('td')[day - 1];
  const count = (day: number) => page.querySelector(`.counts td:nth-child(${day + 1})`)!.textContent!.trim();
  /** jsdom has no screen, so say how wide it is. */
  const setScreen = (wide: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: wide }));
  const click = async (element: Element) => {
    element.dispatchEvent(new Event('click', { bubbles: true }));
    await fixture.whenStable();
  };

  /** Presses the mouse on one day, moves over the others and lets go. */
  const drag = async (name: string, ...days: number[]) => {
    const fire = (target: EventTarget, type: string) =>
      target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, button: 0 }), { pointerType: 'mouse' }));
    fire(cell(name, days[0]), 'pointerdown');
    days.slice(1).forEach(day => fire(cell(name, day), 'pointerenter'));
    fire(document, 'pointerup');
    await fixture.whenStable();
  };
  const editor = () => page.querySelector('app-leave-editor');
  const editorButton = (text: string) =>
    [...editor()!.querySelectorAll('button')].find(b => b.textContent!.trim() === text)!;

  beforeEach(async () => {
    stubDialog();
    setScreen(true);
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22) });
    vi.resetAllMocks();
    api.getUsers.mockReturnValue(of([
      { id: 2, name: 'Arjun', role: 'Developer', location: 'Mumbai', module: 'Sales' },
      { id: 3, name: 'Kavya', role: 'Tester', location: 'Pune', module: 'Sales' }
    ]));
    api.getLeaves.mockImplementation((from: string, to: string) => of([
      { userId: 2, leaveDate: '2026-12-21', type: 'U' },
      { userId: 3, leaveDate: '2026-12-24', type: 'P' },
      { userId: 3, leaveDate: '2026-12-28', type: 'P' }
    ].filter(leave => from <= leave.leaveDate && leave.leaveDate <= to)));
    api.getHolidays.mockReturnValue(of([{ date: '2026-12-25', name: 'Christmas' }]));
    // Like the backend: every day in the range except Christmas and the weekend after it
    api.setLeave.mockImplementation((userId: number, from: string, to: string, type: string) => of(
      ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29']
        .filter(date => from <= date && date <= to)
        .map(leaveDate => ({ userId, leaveDate, type }))));
    api.removeLeave.mockReturnValue(of(undefined));

    TestBed.configureTestingModule({
      providers: [
        { provide: LeaveApiService, useValue: api },
        { provide: AuthService, useValue: { canEdit: (id: number) => id === 2, isGuest: () => false, getUser: () => ({ userId: 2 }) } }
      ]
    });
    fixture = TestBed.createComponent(LeavePlannerComponent);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('loads the right month when one is picked from the dropdown, then moves to the next', async () => {
    const select = page.querySelector<HTMLSelectElement>('.month-select')!;
    select.selectedIndex = 5;
    select.dispatchEvent(new Event('change'));
    expect(api.getLeaves).toHaveBeenLastCalledWith('2026-06-01', '2026-06-30');

    await click(page.querySelector('[aria-label="Next month"]')!);
    expect(api.getLeaves).toHaveBeenLastCalledWith('2026-07-01', '2026-07-31');
  });

  it('moves from December to January of the next year', async () => {
    await click(page.querySelector('[aria-label="Next month"]')!);
    expect(api.getLeaves).toHaveBeenLastCalledWith('2027-01-01', '2027-01-31');
  });

  it('saves a whole drag with one click, also when dragged backwards', async () => {
    await drag('Arjun', 28, 24, 22);
    expect(editor()!.textContent).toContain('4 working days');
    expect(cell('Arjun', 23).classList.contains('marked')).toBe(true);

    await click(editorButton('Planned'));
    expect(api.setLeave).toHaveBeenCalledWith(2, '2026-12-22', '2026-12-28', 'P');
    expect(cell('Arjun', 22).textContent!.trim()).toBe('4 days off');
    expect(cell('Arjun', 28).title).toBe('Planned');
    expect(editor()).toBeNull();
  });

  it('removes leave, and offers it only where there is some', async () => {
    await drag('Arjun', 22);
    expect(editorButton('Remove leave')).toBeUndefined();
    await click(editorButton('×'));

    await drag('Arjun', 21);
    await click(editorButton('Remove leave'));
    expect(api.removeLeave).toHaveBeenCalledWith(2, '2026-12-21', '2026-12-21');
    expect(cell('Arjun', 21).title).toBe('');
  });

  it('waits for the clash check before a leave type can save', async () => {
    const leaves = new Subject<unknown[]>();
    api.getLeaves.mockReturnValueOnce(leaves);
    await drag('Arjun', 24);
    const buttons = [...editor()!.querySelectorAll<HTMLButtonElement>('.types button')];
    expect(buttons).toHaveLength(4);
    expect(buttons.every(b => b.disabled)).toBe(true);
    editorButton('Planned').click();
    expect(api.setLeave).not.toHaveBeenCalled();

    leaves.next([{ userId: 3, leaveDate: '2026-12-24', type: 'P' }]);
    leaves.complete();
    await fixture.whenStable();
    expect(editor()!.querySelector('.clash')!.textContent).toContain('Kavya');
    expect(editorButton('Planned').disabled).toBe(false);
    await click(editorButton('Planned'));
    expect(api.setLeave).toHaveBeenCalledOnce();
  });

  it('allows saving after a failed check only for the dates that failed', async () => {
    api.getHolidays.mockReturnValueOnce(throwError(() => new Error('offline')));
    await drag('Arjun', 24);
    expect(editor()!.textContent).toContain('You can still save');
    expect(editorButton('Planned').disabled).toBe(false);

    const holidays = new Subject<unknown[]>();
    api.getHolidays.mockReturnValueOnce(holidays);
    const to = editor()!.querySelector<HTMLInputElement>('input[name="to"]')!;
    to.value = '2026-12-25';
    to.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(editor()!.textContent).toContain('Checking the dates');
    expect(editorButton('Planned').disabled).toBe(true);

    holidays.next([{ date: '2026-12-24', name: 'Shutdown' }, { date: '2026-12-25', name: 'Christmas' }]);
    holidays.complete();
    await fixture.whenStable();
    expect(editor()!.textContent).toContain('no working day');
    expect(editorButton('Planned').disabled).toBe(true);
  });

  it('warns when few people of the sub-team would be left', async () => {
    await drag('Arjun', 23, 24); // Kavya, the only other one in Sales, is off on the 24th
    expect(editor()!.querySelector('.clash')!.textContent!.replace(/\s+/g, ' '))
      .toContain('Thu 24 Dec: Kavya away, so nobody would be in all day');
    expect(editorButton('Planned').disabled).toBe(false); // it warns, but never blocks
  });

  it('does not open for weekends, holidays or other people', async () => {
    await drag('Arjun', 26); // Saturday
    await drag('Arjun', 25); // holiday
    expect(page.querySelector('.error-banner')).toBeNull();

    await drag('Kavya', 22);
    expect(page.querySelector('.error-banner')!.textContent).toContain('your own row');
    expect(editor()).toBeNull();
  });

  it('keeps the window open with the reason when the server refuses', async () => {
    api.setLeave.mockReturnValue(throwError(() => ({ error: { detail: 'Nope' } })));
    await drag('Arjun', 22);
    await click(editorButton('Planned'));
    expect(editor()!.textContent).toContain('Nope');
    expect(cell('Arjun', 22).title).toBe('');
  });

  it('adds leave with the button, and shows the month it is in', async () => {
    await click(page.querySelector('.add')!);
    const [from, to] = editor()!.querySelectorAll<HTMLInputElement>('input[type=date]');
    expect(from.value).toBe('2026-12-22');

    for (const [input, value] of [[to, '2027-01-05'], [from, '2027-01-04']] as const) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    await click(editorButton('Planned'));

    expect(api.setLeave).toHaveBeenCalledWith(2, '2027-01-04', '2027-01-05', 'P');
    expect(page.querySelector('h1')!.textContent).toBe('January 2027');
  });

  it('draws one leave as one strip, also across a holiday and a weekend', () => {
    const strip = (day: number) => cell('Kavya', day).querySelector('.strip')!.classList;

    expect(strip(24).contains('start')).toBe(true);
    expect(strip(24).contains('end')).toBe(false);
    expect(cell('Kavya', 26).querySelector('.bridge')).not.toBeNull();
    expect(strip(28).contains('start')).toBe(false);
    expect(strip(28).contains('end')).toBe(true);
    expect(cell('Kavya', 29).querySelector('.bridge')).toBeNull();
    expect(cell('Kavya', 24).textContent!.trim()).toBe('2 days off');
  });

  it('counts who is off each working day and follows edits and filters', async () => {
    expect(count(21)).toBe('1');
    expect(count(22)).toBe('0');
    expect(count(25)).toBe(''); // holiday
    expect(count(26)).toBe(''); // Saturday

    await drag('Arjun', 22);
    await click(editorButton('Planned'));
    expect(count(22)).toBe('1');

    TestBed.inject(TeamFilterService).role.set('Tester'); // hides Arjun, who is the one off
    await fixture.whenStable();
    expect(count(22)).toBe('0');
  });

  it('shows today in the side panel, then the day that is clicked', async () => {
    const panel = () => page.querySelector('aside')!.textContent!;
    expect(panel()).toContain('Tuesday 22 December');
    expect(panel()).toContain('2 of 2 are in all day');

    await click(page.querySelector('thead [aria-label^="Mon 21"]')!);
    expect(panel()).toContain('Monday 21 December');
    expect(panel()).toContain('1 of 2 are in all day');
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('opens the day over the page on a small screen, and closes it when the month changes', async () => {
    setScreen(false);
    await click(page.querySelector('.counts [aria-label^="Mon 21"]')!);
    expect(page.querySelector('dialog')!.open).toBe(true);

    await click(page.querySelector('[aria-label="Next month"]')!);
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('shows no count when the month could not be loaded', async () => {
    api.getLeaves.mockReturnValue(throwError(() => new Error()));
    await click(page.querySelector('[aria-label="Next month"]')!);
    expect(page.querySelector('.counts button')).toBeNull();
    expect(page.querySelector('.error-banner')).not.toBeNull();
  });
});
