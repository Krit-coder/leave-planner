import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/**
 * Light or dark mode. The small script in index.html picks the first theme:
 * the saved choice, or else what the computer is set to.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private root = document.documentElement;

  readonly theme = signal<Theme>(this.root.dataset['theme'] === 'dark' ? 'dark' : 'light');

  toggle() {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    this.root.dataset['theme'] = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Private browsing can block storage: the choice then lasts until the page closes
    }
  }
}
