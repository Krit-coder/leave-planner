import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TeamFilterService } from '../../services/team-filter.service';

@Component({
  selector: 'app-team-filters',
  imports: [FormsModule],
  template: `
    <fieldset>
      <legend>Sub-teams</legend>
      @for (team of filter.teams(); track team) {
        <label class="check">
          <input type="checkbox" [checked]="!filter.hiddenTeams().has(team)" (change)="filter.toggleTeam(team)" />
          {{ team }}
        </label>
      }
    </fieldset>

    <label class="pick">
      Role
      <select class="field" [(ngModel)]="filter.role">
        <option value="">All roles</option>
        @for (role of filter.roles(); track role) {
          <option [value]="role">{{ role }}</option>
        }
      </select>
    </label>

    <label class="pick">
      Location
      <select class="field" [(ngModel)]="filter.location">
        <option value="">All locations</option>
        @for (location of filter.locations(); track location) {
          <option [value]="location">{{ location }}</option>
        }
      </select>
    </label>

    @if (filter.active()) {
      <button type="button" class="btn" (click)="filter.clear()">Show everyone</button>
    }
  `,
  styleUrl: './team-filters.component.scss'
})
export class TeamFiltersComponent {
  readonly filter = inject(TeamFilterService);
}
