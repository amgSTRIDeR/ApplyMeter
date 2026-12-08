import { TestBed } from '@angular/core/testing';

import { Theme } from '../../ui/theme/theme';
import { ThemeMenu } from './theme-menu';

describe('ThemeMenu', () => {
  afterEach(() => TestBed.inject(Theme).set('system'));

  it('shows the current theme and switches it', async () => {
    const fixture = TestBed.createComponent(ThemeMenu);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[aria-haspopup]')?.getAttribute('aria-label')).toBe(
      'Theme: System',
    );

    [...element.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
      .find((item) => item.textContent?.includes('Dark'))!
      .click();
    await fixture.whenStable();

    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(element.querySelector('[aria-haspopup]')?.getAttribute('aria-label')).toBe(
      'Theme: Dark',
    );
  });
});
