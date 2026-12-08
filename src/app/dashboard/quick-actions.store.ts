import { Injectable, computed, inject, signal } from '@angular/core';

import { ChromeStorage } from '../persistence/chrome-storage';
import {
  HOTKEY_COMMAND,
  QUICK_NONE,
  resolveQuickMetric,
  type QuickActionSettings,
} from '../persistence/storage-keys';
import { DashboardStore } from './dashboard.store';

/**
 * Quick action settings (toolbar click, quick metric, badge) shared by the
 * dashboard and the settings page. Loaded once, kept in sync with changes
 * made by other extension contexts, and saved optimistically.
 */
@Injectable({ providedIn: 'root' })
export class QuickActionsStore {
  private readonly storage = inject(ChromeStorage);
  private readonly dashboard = inject(DashboardStore);

  /** Null until loaded. */
  readonly settings = signal<QuickActionSettings | null>(null);
  readonly loadFailed = signal(false);

  /** Chrome's key combination for the quick metric, e.g. "Ctrl+Shift+Y"; '' when unassigned. */
  readonly shortcut = signal<string | null>(null);
  readonly shortcutFailed = signal(false);

  /** The metric quick increments use (fallback applied); null when off or not loaded. */
  readonly quickMetric = computed(() => {
    const settings = this.settings();
    return settings ? resolveQuickMetric(settings.hotkeyMetricId, this.dashboard.metrics()) : null;
  });

  /** Explains what the quick metric does, for tooltips and toasts. */
  readonly quickHint = computed(() =>
    this.shortcut()
      ? `${this.shortcut()} adds one to it`
      : 'the keyboard shortcut adds one to it (set it in chrome://extensions/shortcuts)',
  );

  /** Bumped by every save, so a slower first read cannot overwrite it. */
  private saves = 0;

  constructor() {
    this.storage.watchQuickActions((settings) => this.settings.set(settings));
    void this.load();
    void this.loadShortcut();
  }

  /** Saves one setting; throws if storage fails (the next change re-syncs). */
  async save<K extends keyof QuickActionSettings>(
    key: K,
    value: QuickActionSettings[K],
  ): Promise<void> {
    this.saves++;
    this.settings.update((settings) => settings && { ...settings, [key]: value });
    await this.storage.saveQuickAction(key, value);
  }

  /**
   * Sets the quick metric, or turns it off with `QUICK_NONE`; then the
   * toolbar click opens the dashboard again, as there is nothing to add to.
   */
  async setQuickMetric(metricId: string): Promise<void> {
    if (metricId === QUICK_NONE && this.settings()?.toolbarAction === 'increment-metric') {
      await this.save('toolbarAction', 'open-widget');
    }
    await this.save('hotkeyMetricId', metricId);
  }

  private async load(): Promise<void> {
    const saves = this.saves;

    try {
      const settings = await this.storage.loadQuickActions();
      if (this.saves === saves) {
        this.settings.set(settings);
      }
    } catch {
      this.loadFailed.set(true);
    }
  }

  private async loadShortcut(): Promise<void> {
    try {
      const commands = await chrome.commands.getAll();
      this.shortcut.set(commands.find((item) => item.name === HOTKEY_COMMAND)?.shortcut ?? '');
    } catch {
      this.shortcutFailed.set(true);
    }
  }
}
