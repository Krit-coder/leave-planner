import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { LEAVE_LABELS, Leave } from '../../models/leave.model';
import { addDays, toIsoDate } from '../../utils/date';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  readonly labels = LEAVE_LABELS;

  loading = true;
  error = '';

  todayLeaves: Leave[] = [];
  nextWeekLeaves: Leave[] = [];
  nextMonthLeaves: Leave[] = [];

  private userNames = new Map<number, string>();

  constructor(private api: LeaveApiService) { }

  ngOnInit() {
    const now = new Date();
    const today = toIsoDate(now);
    const in7Days = toIsoDate(addDays(now, 7));
    const in30Days = toIsoDate(addDays(now, 30));

    forkJoin({
      users: this.api.getUsers(),
      leaves: this.api.getLeaves(today, in30Days)
    }).subscribe({
      next: ({ users, leaves }) => {
        users.forEach(u => this.userNames.set(u.id, u.name));

        // YYYY-MM-DD strings sort like dates, so plain comparison is safe
        this.todayLeaves = leaves.filter(l => l.leaveDate === today);
        this.nextMonthLeaves = leaves.filter(l => l.leaveDate > today);
        this.nextWeekLeaves = this.nextMonthLeaves.filter(l => l.leaveDate <= in7Days);
        this.loading = false;
      },
      error: () => {
        this.error = 'Could not load leaves. Please try again.';
        this.loading = false;
      }
    });
  }

  getUserName(userId: number): string {
    return this.userNames.get(userId) ?? 'Unknown';
  }
}
