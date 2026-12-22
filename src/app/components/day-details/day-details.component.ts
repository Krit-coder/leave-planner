import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LEAVE_LABELS } from '../../models/leave.model';
import { DaySummary, TeamAvailability, bySubTeam } from '../../utils/availability';

/** Side panel that shows who is off and who is available on one day. */
@Component({
  selector: 'app-day-details',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './day-details.component.html',
  styleUrls: ['./day-details.component.scss']
})
export class DayDetailsComponent implements AfterViewInit {
  readonly labels = LEAVE_LABELS;

  @Input({ required: true }) date!: string; // YYYY-MM-DD
  @Input() filterText = '';
  @Output() closed = new EventEmitter<void>();

  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;

  day!: DaySummary;
  teams: TeamAvailability[] = [];
  total = 0;

  @Input({ required: true }) set summary(summary: DaySummary) {
    this.day = summary;
    this.teams = bySubTeam(summary);
    this.total = summary.off.length + summary.halfDay.length + summary.available.length;
  }

  ngAfterViewInit() {
    // A modal <dialog> closes on Esc and keeps the keyboard focus inside by itself
    this.dialog.nativeElement.showModal();
  }

  close() {
    this.dialog.nativeElement.close();
  }

  /** The dialog has no padding, so a click on the dialog itself is a click outside the panel. */
  onDialogClick(event: MouseEvent) {
    if (event.target === this.dialog.nativeElement) {
      this.close();
    }
  }
}
