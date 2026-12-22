import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, forkJoin } from 'rxjs';
import { LEAVE_LABELS, LeaveType, nextLeaveType } from '../../models/leave.model';
import { User } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { LeaveApiService } from '../../services/leave-api.service';
import { TeamFilterService } from '../../services/team-filter.service';
import { DaySummary, describeDay, summarizeDay } from '../../utils/availability';
import { isWeekend, toIsoDate } from '../../utils/date';
import { DayDetailsComponent } from '../day-details/day-details.component';
import { DaySummaryComponent } from '../day-summary/day-summary.component';
import { TeamFiltersComponent } from '../team-filters/team-filters.component';

interface Day {
  date: string; // YYYY-MM-DD
  number: number;
  name: string;
  holiday: string;
  closed: boolean; // weekend or holiday
  today: boolean;
}

interface Cell {
  day: Day;
  type?: LeaveType;
  startsStrip: boolean;
  endsStrip: boolean;
  text: string;    // shown where the strip starts: "P", "½" or "4 days off"
  bridge?: LeaveType; // closed day in the middle of one leave, e.g. the weekend between Friday and Monday
}

/** From this width on, the day summary has its own panel. Same value as in the SCSS file. */
const WIDE_SCREEN = '(min-width: 1200px)';

@Component({
  selector: 'app-leave-planner',
  imports: [FormsModule, DayDetailsComponent, DaySummaryComponent, TeamFiltersComponent],
  templateUrl: './leave-planner.component.html',
  styleUrl: './leave-planner.component.scss'
})
export class LeavePlannerComponent {
  private api = inject(LeaveApiService);
  private auth = inject(AuthService);
  private injector = inject(Injector);
  readonly filter = inject(TeamFilterService);
  private scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  readonly labels = LEAVE_LABELS;
  readonly describe = describeDay;
  readonly months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  private now = new Date();
  readonly month = signal(this.now.getMonth()); // 0-based
  readonly year = signal(this.now.getFullYear());
  readonly years = signal([-2, -1, 0, 1, 2].map(offset => this.now.getFullYear() + offset));

  readonly loading = signal(true);
  readonly error = signal('');
  readonly panelOpen = signal(true);
  readonly dialogOpen = signal(false);          // small screens: the summary opens over the page
  private clickedDate = signal<string | null>(null);

  private leaves = signal<ReadonlyMap<string, LeaveType>>(new Map());  // "userId_YYYY-MM-DD" → type
  private holidays = signal<ReadonlyMap<string, string>>(new Map());   // "YYYY-MM-DD" → name
  private saving = new Set<string>();                                  // cells waiting for the server
  private monthRequest?: Subscription;

  readonly days = computed<Day[]>(() => {
    const today = toIsoDate(this.now);
    const count = new Date(this.year(), this.month() + 1, 0).getDate();

    return Array.from({ length: count }, (_, i) => {
      const day = new Date(this.year(), this.month(), i + 1);
      const date = toIsoDate(day);
      const holiday = this.holidays().get(date) ?? '';
      return {
        date,
        number: i + 1,
        name: day.toLocaleDateString('en-GB', { weekday: 'short' }),
        holiday,
        closed: isWeekend(day) || !!holiday,
        today: date === today
      };
    });
  });

  /** One table row per person, with the strips of tape worked out. */
  readonly rows = computed(() => this.filter.shown().map(user => ({
    user,
    editable: this.auth.canEdit(user.id),
    cells: this.toCells(user)
  })));

  /** Date → who is off, for the people shown. Empty while loading: no number is better than a wrong "0 off". */
  readonly summaries = computed(() => {
    const result = new Map<string, DaySummary>();
    if (!this.loading() && !this.loadFailed() && this.filter.shown().length) {
      for (const { date } of this.days().filter(day => !day.closed)) {
        result.set(date, summarizeDay(this.filter.shown(), user => this.leaves().get(key(user.id, date))));
      }
    }
    return result;
  });

  /** The clicked day. Before any click: today or the next working day, or else the first one of the month. */
  readonly selectedDate = computed(() => {
    const working = this.days().filter(day => !day.closed).map(day => day.date);
    const today = toIsoDate(this.now);
    const from = working[0] <= today && today <= working.at(-1)! ? today : working[0];
    return this.clickedDate() ?? working.find(date => date >= from)!;
  });
  readonly selected = computed(() => this.summaries().get(this.selectedDate()));
  private loadFailed = signal(false);

  constructor() {
    this.api.getUsers().subscribe({
      next: users => this.filter.users.set(users),
      error: () => this.error.set('Could not load the team. Refresh the page to try again.')
    });
    this.loadMonth();
  }

  /* ---------- MONTH ---------- */
  changeMonth(step: number) {
    const target = new Date(this.year(), this.month() + step, 1);
    this.month.set(target.getMonth());
    this.year.set(target.getFullYear());

    if (!this.years().includes(this.year())) {
      this.years.update(years => [...years, this.year()].sort((a, b) => a - b));
    }
    this.loadMonth();
  }

  loadMonth() {
    const start = toIsoDate(new Date(this.year(), this.month(), 1));
    const end = toIsoDate(new Date(this.year(), this.month() + 1, 0));

    this.monthRequest?.unsubscribe(); // ignore a slower answer for the previous month
    this.leaves.set(new Map());
    this.clickedDate.set(null);
    this.dialogOpen.set(false);
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set('');

    this.monthRequest = forkJoin({
      leaves: this.api.getLeaves(start, end),
      holidays: this.api.getHolidays(start, end)
    }).subscribe({
      next: ({ leaves, holidays }) => {
        this.leaves.set(new Map(leaves.map(l => [key(l.userId, l.leaveDate), l.type])));
        this.holidays.set(new Map(holidays.map(h => [h.date, h.name])));
        this.loading.set(false);
        afterNextRender(() => this.scrollToToday(), { injector: this.injector });
      },
      error: () => {
        this.error.set('Could not load this month. Refresh the page to try again.');
        this.loadFailed.set(true);
        this.loading.set(false);
      }
    });
  }

  goToToday() {
    this.month.set(this.now.getMonth());
    this.year.set(this.now.getFullYear());
    this.loadMonth();
  }

  /** The month can be wider than the screen, so start with today in view. */
  private scrollToToday() {
    const box = this.scroller()?.nativeElement;
    const today = box?.querySelector<HTMLElement>('th.today');
    const names = box?.querySelector<HTMLElement>('th.name');
    if (box && today && names) {
      box.scrollLeft = today.offsetLeft - names.offsetWidth - 3 * today.offsetWidth;
    }
  }

  /* ---------- DAY SUMMARY ---------- */
  selectDay(date: string) {
    this.clickedDate.set(date);
    if (matchMedia(WIDE_SCREEN).matches) {
      this.panelOpen.set(true);
    } else {
      this.dialogOpen.set(true);
    }
  }

  awayCount(day: DaySummary): number {
    return day.off.length + day.halfDay.length;
  }

  /* ---------- EDIT ---------- */
  onCellClick(userId: number, day: Day) {
    if (day.closed || this.auth.isGuest()) {
      return;
    }
    if (!this.auth.canEdit(userId)) {
      this.error.set('You can only edit your own row.');
      return;
    }

    const cell = key(userId, day.date);
    if (this.saving.has(cell)) {
      return; // the last click on this cell is still being saved
    }

    const next = nextLeaveType(this.leaves().get(cell));
    const request: Observable<unknown> = next
      ? this.api.setLeave(userId, day.date, next)
      : this.api.removeLeave(userId, day.date);

    this.error.set('');
    this.saving.add(cell);
    request.subscribe({
      next: () => {
        this.saving.delete(cell);
        this.leaves.update(leaves => {
          const changed = new Map(leaves);
          if (next) {
            changed.set(cell, next);
          } else {
            changed.delete(cell);
          }
          return changed;
        });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.delete(cell);
        this.error.set(err.error?.detail ?? 'Could not save the change. Try again.');
      }
    });
  }

  /* ---------- HELPERS ---------- */
  private toCells(user: User): Cell[] {
    const days = this.days();
    const typeOn = (index: number) => days[index] && this.leaves().get(key(user.id, days[index].date));

    /** The type on the nearest working day in one direction. */
    const neighbor = (index: number, step: 1 | -1) => {
      let i = index + step;
      while (days[i]?.closed) {
        i += step;
      }
      return typeOn(i);
    };

    return days.map((day, i) => {
      const type = typeOn(i);
      const before = neighbor(i, -1);
      const after = neighbor(i, 1);
      const joins = type === 'P' || type === 'U'; // half days never join up
      const bridge = day.closed && before === after && (before === 'P' || before === 'U') ? before : undefined;
      const startsStrip = !joins || before !== type;

      let text = type && !joins ? '½' : type ?? '';
      if (joins && startsStrip) {
        const rest = days.slice(i).filter(d => !d.closed);
        const end = rest.findIndex(d => this.leaves().get(key(user.id, d.date)) !== type);
        const length = end === -1 ? rest.length : end;
        text = length > 1 ? `${length} days off` : type;
      }
      return { day, type, bridge, text, startsStrip, endsStrip: !joins || after !== type };
    });
  }
}

function key(userId: number, date: string): string {
  return `${userId}_${date}`;
}
