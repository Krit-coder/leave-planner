import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Holiday, LEAVE_LABELS, Leave } from '../../models/leave.model';
import { User } from '../../models/user.model';
import { LeaveApiService } from '../../services/leave-api.service';
import { DaySummary, describeDay, summarizeDay } from '../../utils/availability';
import { addDays, isWeekend, toIsoDate, workingDayFrom } from '../../utils/date';
import { toRanges } from '../../utils/leave-ranges';
import { DayDetailsComponent } from '../day-details/day-details.component';

interface PlannerDay {
  date: string;
  past: boolean;
  holiday?: string;
  summary: DaySummary;
}

const WEEKS = 4;
const BUSIEST = 3;

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, DayDetailsComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent {
  private api = inject(LeaveApiService);

  readonly labels = LEAVE_LABELS;
  readonly describe = describeDay;
  readonly maxUpcoming = 6;

  readonly loading = signal(true);
  readonly error = signal('');
  readonly selectedDate = signal<string | null>(null);

  private users = signal<User[]>([]);
  private leaves = signal<Leave[]>([]);
  private holidays = signal(new Map<string, string>());

  private now = new Date();
  readonly today = toIsoDate(this.now);

  /** On a weekend or holiday the board shows the next working day instead. */
  readonly boardDate = computed(() => toIsoDate(workingDayFrom(this.now, this.holidays())));
  readonly board = computed(() => this.summarize(this.boardDate()));
  readonly total = computed(() => this.users().length);

  /** Monday to Friday for four weeks, starting with the week on the board. */
  readonly planner = computed<PlannerDay[]>(() => {
    const first = workingDayFrom(this.now, this.holidays());
    const monday = addDays(first, 1 - first.getDay());

    return Array.from({ length: WEEKS * 7 }, (_, i) => addDays(monday, i))
      .filter(day => !isWeekend(day))
      .map(day => {
        const date = toIsoDate(day);
        return { date, past: date < this.today, holiday: this.holidays().get(date), summary: this.summarize(date) };
      });
  });

  readonly busiest = computed(() => this.planner()
    .filter(day => !day.past && !day.holiday && awayCount(day.summary) > 1)
    .sort((a, b) => awayCount(b.summary) - awayCount(a.summary) || a.date.localeCompare(b.date))
    .slice(0, BUSIEST));

  readonly upcoming = computed(() => {
    const names = new Map(this.users().map(u => [u.id, u.name]));
    return toRanges(this.leaves(), this.holidays())
      .filter(range => range.from > this.boardDate())
      .map(range => ({ ...range, name: names.get(range.userId) ?? 'Unknown' }));
  });

  readonly selected = computed(() => this.planner().find(day => day.date === this.selectedDate()));

  constructor() {
    const from = toIsoDate(addDays(this.now, -7));
    const to = toIsoDate(addDays(this.now, WEEKS * 7 + 7));

    forkJoin({
      users: this.api.getUsers(),
      leaves: this.api.getLeaves(from, to),
      holidays: this.api.getHolidays(from, to)
    }).subscribe({
      next: ({ users, leaves, holidays }) => {
        this.users.set(users);
        this.leaves.set(leaves);
        this.holidays.set(new Map(holidays.map((h: Holiday) => [h.date, h.name])));
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load the team. Refresh the page to try again.');
        this.loading.set(false);
      }
    });
  }

  private summarize(date: string): DaySummary {
    const types = new Map(this.leaves().filter(l => l.leaveDate === date).map(l => [l.userId, l.type]));
    return summarizeDay(this.users(), user => types.get(user.id));
  }
}

function awayCount(day: DaySummary): number {
  return day.off.length + day.halfDay.length * 0.5;
}
