import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, forkJoin } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { AuthService } from '../../services/auth.service';
import { User } from '../../models/user.model';
import { LEAVE_LABELS, LeaveType, nextLeaveType } from '../../models/leave.model';
import { DaySummary, summarizeDay } from '../../utils/availability';
import { toIsoDate } from '../../utils/date';
import { DayDetailsComponent } from '../day-details/day-details.component';

@Component({
  selector: 'app-leave-planner',
  standalone: true,
  imports: [CommonModule, FormsModule, DayDetailsComponent],
  templateUrl: './leave-planner.component.html',
  styleUrls: ['./leave-planner.component.scss']
})
export class LeavePlannerComponent implements OnInit {
  readonly labels = LEAVE_LABELS;
  readonly months = [
    'January', 'February', 'March', 'April',
    'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'
  ];

  users: User[] = [];
  filteredUsers: User[] = [];

  selectedRole = 'ALL';
  selectedLocation = 'ALL';
  selectedModule = 'ALL';
  roles: string[] = [];
  locations: string[] = [];
  modules: string[] = [];
  showFilters = false;

  currentMonth = new Date().getMonth(); // 0-based
  currentYear = new Date().getFullYear();
  years: number[] = [];
  daysInMonth: number[] = [];

  summaries = new Map<number, DaySummary>(); // working day → who is off, for the filtered people
  selectedDay: number | null = null;         // the day open in the side panel

  loading = true;
  error = '';

  private leaves = new Map<string, LeaveType>();   // "userId_YYYY-MM-DD" → type
  private holidays = new Map<string, string>();    // "YYYY-MM-DD" → name
  private saving = new Set<string>();              // cells waiting for the server
  private editableIds = new Set<number>();
  private monthRequest?: Subscription;

  constructor(
    private api: LeaveApiService,
    private authService: AuthService
  ) { }

  ngOnInit() {
    for (let year = this.currentYear - 2; year <= this.currentYear + 2; year++) {
      this.years.push(year);
    }

    this.api.getUsers().subscribe({
      next: users => {
        this.users = users;
        this.editableIds = new Set(users.map(u => u.id).filter(id => this.authService.canEdit(id)));
        this.roles = this.filterOptions(users.map(u => u.role));
        this.locations = this.filterOptions(users.map(u => u.location));
        this.modules = this.filterOptions(users.map(u => u.module));
        this.applyFilters();
      },
      error: () => this.error = 'Could not load the team. Please try again.'
    });
    this.loadMonth();
  }

  /* ---------- MONTH ---------- */
  changeMonth(step: number) {
    const target = new Date(this.currentYear, this.currentMonth + step, 1);
    this.currentMonth = target.getMonth();
    this.currentYear = target.getFullYear();

    if (!this.years.includes(this.currentYear)) {
      this.years = [...this.years, this.currentYear].sort((a, b) => a - b);
    }
    this.loadMonth();
  }

  onMonthYearChange() {
    this.loadMonth();
  }

  private loadMonth() {
    const totalDays = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
    this.daysInMonth = Array.from({ length: totalDays }, (_, i) => i + 1);

    const start = this.getDate(1);
    const end = this.getDate(totalDays);

    this.monthRequest?.unsubscribe(); // ignore a slower answer for the previous month
    this.leaves.clear();
    this.summaries.clear();
    this.selectedDay = null;
    this.loading = true;
    this.error = '';

    this.monthRequest = forkJoin({
      leaves: this.api.getLeaves(start, end),
      holidays: this.api.getHolidays(start, end)
    }).subscribe({
      next: ({ leaves, holidays }) => {
        this.leaves = new Map(leaves.map(l => [this.key(l.userId, l.leaveDate), l.type]));
        this.holidays = new Map(holidays.map(h => [h.date, h.name]));
        this.loading = false;
        this.updateSummaries();
      },
      error: () => {
        this.error = 'Could not load this month. Please try again.';
        this.loading = false;
      }
    });
  }

  /* ---------- EDIT ---------- */
  onCellClick(userId: number, day: number) {
    if (this.isDisabledDay(day) || this.authService.isGuest()) {
      return;
    }
    if (!this.canEdit(userId)) {
      this.error = 'You can only edit your own calendar.';
      return;
    }

    const date = this.getDate(day);
    const key = this.key(userId, date);
    if (this.saving.has(key)) {
      return; // the last click on this cell is still being saved
    }

    const next = nextLeaveType(this.leaves.get(key));
    const request: Observable<unknown> = next
      ? this.api.setLeave(userId, date, next)
      : this.api.removeLeave(userId, date);

    this.error = '';
    this.saving.add(key);
    request.subscribe({
      next: () => {
        this.saving.delete(key);
        if (next) {
          this.leaves.set(key, next);
        } else {
          this.leaves.delete(key);
        }
        this.updateSummaries();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.delete(key);
        this.error = err.error?.detail ?? 'Could not save the change. Please try again.';
      }
    });
  }

  canEdit(userId: number): boolean {
    return this.editableIds.has(userId);
  }

  getLeave(userId: number, day: number): LeaveType | undefined {
    return this.leaves.get(this.key(userId, this.getDate(day)));
  }

  /* ---------- WHO IS OFF ---------- */
  /** Runs only when leaves, people or filters change, not on every screen refresh. */
  private updateSummaries() {
    this.summaries.clear();
    if (this.loading || !this.filteredUsers.length) {
      return; // no numbers is better than a wrong "0 off"
    }
    for (const day of this.daysInMonth.filter(d => !this.isDisabledDay(d))) {
      this.summaries.set(day, summarizeDay(this.filteredUsers, u => this.getLeave(u.id, day)));
    }
  }

  countLabel(day: number, summary: DaySummary): string {
    const half = summary.halfDay.length ? `, ${summary.halfDay.length} on half day` : '';
    return `${this.getDayName(day)} ${day}: ${summary.off.length} of ${this.filteredUsers.length} off${half}. Show details`;
  }

  /** The active filters in words, for the side panel. Empty when everyone is shown. */
  get filterText(): string {
    return [this.selectedRole, this.selectedLocation, this.selectedModule]
      .filter(value => value !== 'ALL')
      .join(' · ');
  }

  /* ---------- FILTERS ---------- */
  applyFilters() {
    this.filteredUsers = this.users.filter(u =>
      (this.selectedRole === 'ALL' || u.role === this.selectedRole) &&
      (this.selectedLocation === 'ALL' || u.location === this.selectedLocation) &&
      (this.selectedModule === 'ALL' || u.module === this.selectedModule)
    );
    this.updateSummaries();
  }

  private filterOptions(values: string[]): string[] {
    return ['ALL', ...new Set(values.filter(Boolean))];
  }

  /* ---------- DAYS ---------- */
  getDate(day: number): string {
    return toIsoDate(new Date(this.currentYear, this.currentMonth, day));
  }

  getDayName(day: number): string {
    return new Date(this.currentYear, this.currentMonth, day)
      .toLocaleDateString('en-US', { weekday: 'short' });
  }

  isWeekend(day: number): boolean {
    const dayOfWeek = new Date(this.currentYear, this.currentMonth, day).getDay();
    return dayOfWeek === 0 || dayOfWeek === 6;
  }

  isHoliday(day: number): boolean {
    return this.holidays.has(this.getDate(day));
  }

  getHolidayName(day: number): string {
    return this.holidays.get(this.getDate(day)) ?? '';
  }

  isDisabledDay(day: number): boolean {
    return this.isWeekend(day) || this.isHoliday(day);
  }

  private key(userId: number, date: string): string {
    return `${userId}_${date}`;
  }
}
