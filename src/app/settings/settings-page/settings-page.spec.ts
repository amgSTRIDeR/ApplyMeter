import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SettingsPage } from './settings-page';

describe('SettingsPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('shows the Chrome shortcut as keys', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await new Promise((resolve) => setTimeout(resolve, 10));
    await fixture.whenStable();

    const keys = [...fixture.nativeElement.querySelectorAll('.keys kbd')].map((kbd: Element) =>
      kbd.textContent?.trim(),
    );

    expect(keys).toEqual(['Ctrl', 'Shift', 'Y']);
  });

  it('opens the import window when shown in the toolbar popup', async () => {
    const getViews = vi.fn(() => [window]);
    const create = vi.fn(async () => ({}));
    Object.assign(chrome, { windows: { create } });
    const close = vi.spyOn(window, 'close').mockImplementation(() => {});
    Object.assign(chrome, { extension: { getViews } });
    const runtime = chrome.runtime;
    Object.assign(chrome, {
      runtime: { ...runtime, getURL: (path: string) => `chrome-extension://test/${path}` },
    });

    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    await fixture.componentInstance.startImport();

    expect(getViews).toHaveBeenCalledWith({ type: 'popup' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'popup', url: expect.stringContaining('#/import') }),
    );
    expect(close).toHaveBeenCalled();

    close.mockRestore();
    delete (chrome as { extension?: unknown }).extension;
    delete (chrome as { windows?: unknown }).windows;
    Object.assign(chrome, { runtime });
  });
});
