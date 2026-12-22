import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { TeamFiltersComponent } from '../team-filters/team-filters.component';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, TeamFiltersComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  readonly theme = inject(ThemeService);

  /** Read again after every page change, because login and logout always change the page. */
  readonly session = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => ({
        url: event.urlAfterRedirects,
        loggedIn: this.auth.isLoggedIn(),
        guest: this.auth.isGuest(),
        name: this.auth.getUser().name ?? ''
      }))
    )
  );

  readonly onCalendar = computed(() => this.session()?.url.startsWith('/leave-planner') ?? false);

  leave() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
