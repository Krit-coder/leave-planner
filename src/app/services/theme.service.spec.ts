import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  it('starts with the theme of the page, switches it and remembers the choice', () => {
    document.documentElement.dataset['theme'] = 'dark';
    const service = new ThemeService();
    expect(service.theme()).toBe('dark');

    service.toggle();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
  });
});
