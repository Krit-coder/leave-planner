import { AfterViewInit, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { DaySummary } from '../../utils/availability';
import { DaySummaryComponent } from '../day-summary/day-summary.component';

/** The day summary in a panel over the page, for places without a fixed side panel. */
@Component({
  selector: 'app-day-details',
  imports: [DaySummaryComponent],
  template: `
    <dialog #dialog aria-label="Day details" (close)="closed.emit()" (click)="onDialogClick($event)">
      <div class="panel">
        <button type="button" class="btn" (click)="close()">Close</button>
        <app-day-summary [date]="date()" [summary]="summary()" [filterText]="filterText()" />
      </div>
    </dialog>
  `,
  styleUrl: './day-details.component.scss'
})
export class DayDetailsComponent implements AfterViewInit {
  readonly date = input.required<string>(); // YYYY-MM-DD
  readonly summary = input.required<DaySummary>();
  readonly filterText = input('');
  readonly closed = output<void>();

  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit() {
    // A modal <dialog> closes on Esc and keeps the keyboard focus inside by itself
    this.dialog().nativeElement.showModal();
  }

  close() {
    this.dialog().nativeElement.close();
  }

  /** The dialog has no padding, so a click on the dialog itself is a click outside the panel. */
  onDialogClick(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }
}
