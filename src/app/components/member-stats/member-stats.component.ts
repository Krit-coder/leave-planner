import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import { LeaveApiService } from '../../services/leave-api.service';
import { Leave } from '../../models/leave.model';
import { User } from '../../models/user.model';

interface StatsRow {
  name: string;
  role: string;
  planned: number;
  unplanned: number;
  halfDays: number;
  total: number; // in days: a half day counts as 0.5
}

@Component({
  selector: 'app-member-stats',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './member-stats.component.html',
  styleUrls: ['./member-stats.component.scss']
})
export class MemberStatsComponent implements OnInit {
  year = new Date().getFullYear();
  years = [this.year - 2, this.year - 1, this.year, this.year + 1];

  rows: StatsRow[] = [];
  loading = true;
  error = '';

  private request?: Subscription;

  constructor(private api: LeaveApiService) { }

  ngOnInit() {
    this.load();
  }

  load() {
    this.request?.unsubscribe(); // ignore a slower answer for the year picked before
    this.loading = true;
    this.error = '';

    this.request = forkJoin({
      users: this.api.getUsers(),
      leaves: this.api.getLeaves(`${this.year}-01-01`, `${this.year}-12-31`)
    }).subscribe({
      next: ({ users, leaves }) => {
        this.rows = users.map(u => this.toRow(u, leaves.filter(l => l.userId === u.id)));
        this.loading = false;
      },
      error: () => {
        this.error = 'Could not load the statistics. Please try again.';
        this.loading = false;
      }
    });
  }

  private toRow(user: User, leaves: Leave[]): StatsRow {
    const planned = leaves.filter(l => l.type === 'P').length;
    const unplanned = leaves.filter(l => l.type === 'U').length;
    const halfDays = leaves.length - planned - unplanned;
    return {
      name: user.name,
      role: user.role,
      planned,
      unplanned,
      halfDays,
      total: planned + unplanned + halfDays * 0.5
    };
  }
}
