import { TestBed } from '@angular/core/testing';

import { SettingsPage } from './settings-page';

describe('SettingsPage', () => {
  it('shows the Chrome shortcut as keys', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await new Promise((resolve) => setTimeout(resolve, 10));
    await fixture.whenStable();

    const keys = [...fixture.nativeElement.querySelectorAll('.keys kbd')].map((kbd: Element) =>
      kbd.textContent?.trim(),
    );

    expect(keys).toEqual(['Ctrl', 'Shift', 'Y']);
  });
});
