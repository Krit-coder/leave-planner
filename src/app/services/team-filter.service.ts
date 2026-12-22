import { Injectable, computed, signal } from '@angular/core';
import { User } from '../models/user.model';

/** Who the calendar shows. Shared by the calendar and the filters in the sidebar. */
@Injectable({ providedIn: 'root' })
export class TeamFilterService {
  readonly users = signal<User[]>([]);

  readonly role = signal('');       // '' = all
  readonly location = signal('');   // '' = all
  readonly hiddenTeams = signal<ReadonlySet<string>>(new Set());

  readonly roles = computed(() => distinct(this.users().map(u => u.role)));
  readonly locations = computed(() => distinct(this.users().map(u => u.location)));
  readonly teams = computed(() => distinct(this.users().map(u => u.module)));

  readonly shown = computed(() => this.users().filter(u =>
    (!this.role() || u.role === this.role())
    && (!this.location() || u.location === this.location())
    && !this.hiddenTeams().has(u.module)));

  readonly active = computed(() => !!this.role() || !!this.location() || this.hiddenTeams().size > 0);

  /** The filters in words, e.g. "Developer, Pune, Sales". Empty when everyone is shown. */
  readonly text = computed(() => {
    const teams = this.hiddenTeams().size ? this.teams().filter(t => !this.hiddenTeams().has(t)) : [];
    return [this.role(), this.location(), ...teams].filter(Boolean).join(', ');
  });

  toggleTeam(team: string) {
    const hidden = new Set(this.hiddenTeams());
    if (!hidden.delete(team)) {
      hidden.add(team);
    }
    this.hiddenTeams.set(hidden);
  }

  clear() {
    this.role.set('');
    this.location.set('');
    this.hiddenTeams.set(new Set());
  }
}

function distinct(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort();
}
