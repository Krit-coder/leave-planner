import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from './components/sidebar/sidebar.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SidebarComponent],
  template: `
    <app-sidebar />
    <div class="content"><router-outlet /></div>
  `,
  styles: `
    :host {
      display: flex;
    }

    .content {
      flex: 1;
      min-width: 0;
    }

    @media (max-width: 900px) {
      :host {
        display: block;
      }
    }
  `
})
export class AppComponent { }
