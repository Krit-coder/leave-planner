import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { LEAVE_LABELS } from '../../models/leave.model';
import { DaySummary, bySubTeam } from '../../utils/availability';

/** Who is off and who is in on one day. */
@Component({
  selector: 'app-day-summary',
  imports: [DatePipe],
  templateUrl: './day-summary.component.html',
  styleUrl: './day-summary.component.scss'
})
export class DaySummaryComponent {
  readonly labels = LEAVE_LABELS;

  readonly date = input.required<string>(); // YYYY-MM-DD
  readonly summary = input.required<DaySummary>();
  readonly filterText = input('');

  readonly teams = computed(() => bySubTeam(this.summary()));
  readonly total = computed(() => this.teams().reduce((sum, team) => sum + team.total, 0));

  initials(name: string): string {
    const words = name.trim().split(/\s+/);
    return ((words[0]?.[0] ?? '') + (words.length > 1 ? words.at(-1)![0] : '')).toUpperCase();
  }
}
