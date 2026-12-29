import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { AfterViewInit, Component, ElementRef, afterRenderEffect, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { LEAVE_LABELS, Leave, LeaveType } from '../../models/leave.model';
import { User } from '../../models/user.model';
import { LeaveApiService } from '../../services/leave-api.service';
import { findClashes } from '../../utils/clashes';
import { addDays, isWeekend, parseIsoDate, toIsoDate } from '../../utils/date';

export interface LeaveSelection {
  userId: number;
  from: string; // YYYY-MM-DD
  to: string;
}

/** What changed: replace the person's days in this range with these leaves. */
export interface LeaveChange extends LeaveSelection {
  leaves: Leave[];
}

const MAX_SHOWN_CLASHES = 3;
const MAX_RANGE_DAYS = 92; // same limit as the backend

/** Small window to add, change or remove leave. One click on a leave type saves the whole range. */
@Component({
  selector: 'app-leave-editor',
  imports: [DatePipe, FormsModule],
  templateUrl: './leave-editor.component.html',
  styleUrl: './leave-editor.component.scss'
})
export class LeaveEditorComponent implements AfterViewInit {
  private api = inject(LeaveApiService);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly labels = LEAVE_LABELS;
  readonly types: LeaveType[] = ['P', 'U', '1HF', '2HF'];

  readonly start = input.required<LeaveSelection>();
  readonly users = input.required<User[]>();      // everyone, to find clashes
  readonly editable = input.required<User[]>();   // whose leave may be changed
  readonly anchor = input<DOMRect>();             // open next to this cell; without it, in the middle

  readonly changed = output<LeaveChange>();
  readonly closed = output<void>();

  readonly userId = linkedSignal(() => this.start().userId);
  readonly from = linkedSignal(() => this.start().from);
  readonly to = linkedSignal(() => this.start().to);

  readonly saving = signal(false);
  readonly error = signal('');

  readonly person = computed(() => this.users().find(u => u.id === this.userId()));

  /** Why the dates can't be used, or '' when they can. */
  readonly dateProblem = computed(() => {
    if (!this.from() || !this.to()) {
      return 'Choose both dates.';
    }
    if (this.to() < this.from()) {
      return 'The last day is before the first day.';
    }
    if (toIsoDate(addDays(parseIsoDate(this.from()), MAX_RANGE_DAYS - 1)) < this.to()) {
      return `Leave can be at most ${MAX_RANGE_DAYS} days at a time.`;
    }
    return '';
  });

  /** Leave and holidays in the chosen range. Asked from the server, as it can lie outside the month on screen. */
  private range = signal<{ from: string; to: string; leaves: Leave[]; holidays: Set<string> } | null>(null);
  readonly loadFailed = signal(false);

  /** null while the range is still loading. */
  readonly workingDays = computed(() => {
    const range = this.range();
    if (this.dateProblem() || !range || range.from !== this.from() || range.to !== this.to()) {
      return null;
    }
    const days: string[] = [];
    for (let day = parseIsoDate(range.from); toIsoDate(day) <= range.to; day = addDays(day, 1)) {
      if (!isWeekend(day) && !range.holidays.has(toIsoDate(day))) {
        days.push(toIsoDate(day));
      }
    }
    return days;
  });

  // Wait for the clash and holiday checks. A failed check still allows an informed save.
  readonly canSave = computed(() =>
    !this.saving() && !this.dateProblem() && (this.loadFailed() || !!this.workingDays()?.length));

  readonly hasLeave = computed(() =>
    !!this.workingDays() && this.range()!.leaves.some(l => l.userId === this.userId()));

  readonly clashes = computed(() => {
    const person = this.person();
    const days = this.workingDays();
    return person && days ? findClashes(person, this.users(), this.range()!.leaves, days) : [];
  });
  readonly shownClashes = computed(() => this.clashes().slice(0, MAX_SHOWN_CLASHES));

  constructor() {
    // The window grows when the clashes, the remove button or a message appear, so check its place again
    afterRenderEffect(() => {
      this.clashes();
      this.hasLeave();
      this.workingDays();
      this.error();
      this.place(this.dialog().nativeElement);
    });

    const dates = computed(() => this.dateProblem() ? null : { from: this.from(), to: this.to() },
      { equal: (a, b) => a?.from === b?.from && a?.to === b?.to });

    toObservable(dates).pipe(
      tap(() => {
        this.range.set(null);
        this.loadFailed.set(false);
      }),
      switchMap(range => range
        ? forkJoin({
          leaves: this.api.getLeaves(range.from, range.to),
          holidays: this.api.getHolidays(range.from, range.to)
        }).pipe(
          map(({ leaves, holidays }) => ({ ...range, leaves, holidays: new Set(holidays.map(h => h.date)) })),
          catchError(() => {
            this.loadFailed.set(true);
            return of(null);
          }))
        : of(null)),
      takeUntilDestroyed()
    ).subscribe(range => this.range.set(range));
  }

  ngAfterViewInit() {
    const dialog = this.dialog().nativeElement;
    dialog.showModal();
    this.place(dialog);
  }

  save(type: LeaveType) {
    if (!this.canSave()) {
      return;
    }
    const selection = { userId: this.userId(), from: this.from(), to: this.to() };
    this.send(this.api.setLeave(selection.userId, selection.from, selection.to, type), selection);
  }

  remove() {
    const selection = { userId: this.userId(), from: this.from(), to: this.to() };
    this.send(this.api.removeLeave(selection.userId, selection.from, selection.to).pipe(map(() => [])), selection);
  }

  close() {
    this.dialog().nativeElement.close();
  }

  /** The dialog has no padding, so a click on the dialog itself is a click outside the window. */
  onDialogClick(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }

  private send(request: ReturnType<LeaveApiService['setLeave']>, selection: LeaveSelection) {
    this.saving.set(true);
    this.error.set('');
    request.subscribe({
      next: leaves => {
        this.changed.emit({ ...selection, leaves });
        this.close();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.detail ?? 'Could not save the change. Try again.');
      }
    });
  }

  /** Next to the cell: below it if possible, else above it, and always completely on the screen. */
  private place(dialog: HTMLDialogElement) {
    const cell = this.anchor();
    if (!cell || innerWidth < 700) {
      return;
    }
    const gap = 8;
    const { offsetWidth: width, offsetHeight: height } = dialog;
    const below = cell.bottom + gap;
    const above = cell.top - gap - height;
    const lowest = innerHeight - gap - height;

    const top = below <= lowest || above < gap ? Math.min(below, lowest) : above;
    dialog.style.margin = '0';
    dialog.style.left = `${Math.max(gap, Math.min(cell.left, innerWidth - width - gap))}px`;
    dialog.style.top = `${Math.max(gap, top)}px`;
  }
}
