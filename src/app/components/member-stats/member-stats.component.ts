import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import { Leave } from '../../models/leave.model';
import { User } from '../../models/user.model';
import { LeaveApiService } from '../../services/leave-api.service';

interface StatsRow {
  id: number;
  name: string;
  role: string;
  planned: number;
  unplanned: number;
  halfDays: number;
  total: number; // in days: a half day counts as 0.5
}

@Component({
  selector: 'app-member-stats',
  imports: [FormsModule],
  templateUrl: './member-stats.component.html',
  styleUrl: './member-stats.component.scss'
})
export class MemberStatsComponent {
  private api = inject(LeaveApiService);
  private request?: Subscription;

  readonly year = signal(new Date().getFullYear());
  readonly years = [-2, -1, 0, 1].map(offset => this.year() + offset);

  readonly rows = signal<StatsRow[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  /** The longest bar fills the column. */
  readonly longest = computed(() => Math.max(1, ...this.rows().map(row => row.total)));

  constructor() {
    this.load();
  }

  load() {
    this.request?.unsubscribe(); // ignore a slower answer for the year picked before
    this.loading.set(true);
    this.error.set('');

    this.request = forkJoin({
      users: this.api.getUsers(),
      leaves: this.api.getLeaves(`${this.year()}-01-01`, `${this.year()}-12-31`)
    }).subscribe({
      next: ({ users, leaves }) => {
        this.rows.set(users.map(u => this.toRow(u, leaves.filter(l => l.userId === u.id))));
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load this year. Refresh the page to try again.');
        this.loading.set(false);
      }
    });
  }

  percent(days: number): number {
    return (days / this.longest()) * 100;
  }

  private toRow(user: User, leaves: Leave[]): StatsRow {
    const planned = leaves.filter(l => l.type === 'P').length;
    const unplanned = leaves.filter(l => l.type === 'U').length;
    const halfDays = leaves.length - planned - unplanned;
    return {
      id: user.id,
      name: user.name,
      role: user.role,
      planned,
      unplanned,
      halfDays,
      total: planned + unplanned + halfDays * 0.5
    };
  }
}
