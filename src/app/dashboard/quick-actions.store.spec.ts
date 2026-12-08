import { TestBed } from '@angular/core/testing';

import { QUICK_NONE, STORAGE_KEYS } from '../persistence/storage-keys';
import { QuickActionsStore } from './quick-actions.store';

const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

describe('QuickActionsStore', () => {
  beforeEach(async () => {
    await chrome.storage.local.set({
      [STORAGE_KEYS.toolbarAction]: 'increment-metric',
      [STORAGE_KEYS.hotkeyMetricId]: 'interviews',
    });
  });

  afterEach(async () => {
    await chrome.storage.local.clear();
  });

  it('loads the quick metric and the shortcut hint', async () => {
    const store = TestBed.inject(QuickActionsStore);
    await settle();

    expect(store.quickMetric()?.id).toBe('interviews');
    expect(store.quickHint()).toBe('Ctrl+Shift+Y adds one to it');
  });

  it('turning the quick metric off also stops the toolbar click adding to it', async () => {
    const store = TestBed.inject(QuickActionsStore);
    await settle();

    await store.setQuickMetric(QUICK_NONE);
    await settle();

    expect(store.quickMetric()).toBeNull();
    const stored = await chrome.storage.local.get([
      STORAGE_KEYS.toolbarAction,
      STORAGE_KEYS.hotkeyMetricId,
    ]);
    expect(stored).toEqual({
      [STORAGE_KEYS.toolbarAction]: 'open-widget',
      [STORAGE_KEYS.hotkeyMetricId]: QUICK_NONE,
    });
  });
});
