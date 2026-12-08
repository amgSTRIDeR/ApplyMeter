import { Injectable } from '@angular/core';

import type { PersistedAppState } from '../dashboard/dashboard.models';
import { normalizeState } from './state-normalizer';
import {
  parseQuickActionSettings,
  QUICK_ACTION_STORAGE_KEYS,
  STORAGE_KEYS,
  type QuickActionSettings,
} from './storage-keys';

type QuickActionStorageKey = Exclude<
  (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS],
  typeof STORAGE_KEYS.state
>;

const QUICK_ACTION_KEY: Record<keyof QuickActionSettings, QuickActionStorageKey> = {
  toolbarAction: STORAGE_KEYS.toolbarAction,
  hotkeyMetricId: STORAGE_KEYS.hotkeyMetricId,
  badgeMetricId: STORAGE_KEYS.badgeMetricId,
  badgePeriod: STORAGE_KEYS.badgePeriod,
};

/**
 * Thin wrapper around `chrome.storage.local`. Side effects such as updating
 * the toolbar popup or badge are handled by the background service worker,
 * which listens to storage changes.
 */
@Injectable({
  providedIn: 'root',
})
export class ChromeStorage {
  async load(): Promise<PersistedAppState> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.state);

    return normalizeState(result[STORAGE_KEYS.state]);
  }

  async save(state: PersistedAppState): Promise<void> {
    await chrome.storage.local.set({ [STORAGE_KEYS.state]: state });
  }

  /**
   * Notifies about state written by another extension context (background
   * worker, another popup or tab). Returns an unsubscribe function.
   */
  watchState(listener: (state: PersistedAppState) => void): () => void {
    const handler = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
      const change = changes[STORAGE_KEYS.state];

      if (areaName === 'local' && change) {
        listener(normalizeState(change.newValue));
      }
    };

    chrome.storage.onChanged.addListener(handler);

    return () => chrome.storage.onChanged.removeListener(handler);
  }

  /** Calls `listener` with fresh quick action settings whenever one changes. */
  watchQuickActions(listener: (settings: QuickActionSettings) => void): () => void {
    const handler = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
      if (areaName === 'local' && QUICK_ACTION_STORAGE_KEYS.some((key) => key in changes)) {
        void this.loadQuickActions().then(listener);
      }
    };

    chrome.storage.onChanged.addListener(handler);

    return () => chrome.storage.onChanged.removeListener(handler);
  }

  async loadQuickActions(): Promise<QuickActionSettings> {
    const result = await chrome.storage.local.get(QUICK_ACTION_STORAGE_KEYS);

    return parseQuickActionSettings(result);
  }

  async saveQuickAction<K extends keyof QuickActionSettings>(
    key: K,
    value: QuickActionSettings[K],
  ): Promise<void> {
    await chrome.storage.local.set({ [QUICK_ACTION_KEY[key]]: value });
  }
}
