import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { BADGE_PERIODS, PERIOD_LABELS, isBadgePeriod } from '../../dashboard/dashboard.models';
import { DashboardStore } from '../../dashboard/dashboard.store';
import { getLocalDateString } from '../../dashboard/date-utils';
import { ChromeStorage } from '../../persistence/chrome-storage';
import { parseBackup } from '../../persistence/state-normalizer';
import { Button } from '../../ui/button/button';
import { confirm } from '../../ui/dialog/confirm-dialog';
import { Dialog } from '../../ui/dialog/dialog';
import { Icon } from '../../ui/icon/icon';
import { Segmented, type SegmentedOption } from '../../ui/segmented/segmented';
import { Theme, type ThemePreference } from '../../ui/theme/theme';
import { Toasts } from '../../ui/toast/toast';
import {
  BADGE_HIDDEN,
  HOTKEY_COMMAND,
  resolveBadgeMetric,
  resolveQuickMetric,
  type QuickActionSettings,
} from '../../persistence/storage-keys';

@Component({
  selector: 'app-settings-page',
  imports: [Button, Icon, Segmented],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  readonly store = inject(DashboardStore);
  private readonly chromeStorage = inject(ChromeStorage);
  private readonly dialog = inject(Dialog);
  private readonly toasts = inject(Toasts);
  readonly theme = inject(Theme);

  readonly themeOptions: SegmentedOption<ThemePreference>[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  readonly version = globalThis.chrome?.runtime?.getManifest?.().version ?? '';

  readonly badgeHidden = BADGE_HIDDEN;
  readonly badgePeriods = BADGE_PERIODS;
  readonly periodLabels = PERIOD_LABELS;

  readonly quickActions = signal<QuickActionSettings | null>(null);
  readonly isSavingQuickActions = signal(false);
  readonly quickActionsError = signal('');
  readonly shortcut = signal<string | null>(null);
  readonly shortcutError = signal('');

  readonly isImporting = signal(false);

  /** Shortcut split into keys for display, e.g. ['Ctrl', 'Shift', 'Y']. */
  readonly shortcutKeys = computed(() => {
    const shortcut = this.shortcut();
    return shortcut && shortcut !== 'Not assigned' ? shortcut.split('+') : [];
  });

  readonly quickActionsDisabled = computed(
    () => !this.quickActions() || this.isSavingQuickActions(),
  );

  /** Metric actually used by quick increments (with fallback applied). */
  readonly hotkeyMetricId = computed(
    () =>
      resolveQuickMetric(this.quickActions()?.hotkeyMetricId ?? null, this.store.metrics())?.id ??
      '',
  );

  readonly badgeMetricId = computed(() => {
    const settings = this.quickActions();

    return settings
      ? (resolveBadgeMetric(settings.badgeMetricId, this.store.metrics())?.id ?? BADGE_HIDDEN)
      : '';
  });

  constructor() {
    void this.loadQuickActions();
    void this.loadShortcut();
  }

  private async loadQuickActions(): Promise<void> {
    try {
      this.quickActions.set(await this.chromeStorage.loadQuickActions());
    } catch {
      this.quickActionsError.set('Failed to load quick action settings.');
    }
  }

  private async loadShortcut(): Promise<void> {
    try {
      const commands = await chrome.commands.getAll();
      const command = commands.find((item) => item.name === HOTKEY_COMMAND);

      this.shortcut.set(command?.shortcut || 'Not assigned');
    } catch {
      this.shortcutError.set('Could not read keyboard shortcuts.');
    }
  }

  async openShortcutSettings(): Promise<void> {
    // chrome:// links cannot be followed from extension pages directly.
    try {
      await chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    } catch {
      this.shortcutError.set('Open chrome://extensions/shortcuts to change the shortcut.');
    }
  }

  updateToolbarAction(value: string): void {
    if (value === 'open-widget' || value === 'increment-metric') {
      void this.saveQuickAction('toolbarAction', value);
    }
  }

  updateHotkeyMetric(metricId: string): void {
    if (this.store.metrics().some((metric) => metric.id === metricId)) {
      void this.saveQuickAction('hotkeyMetricId', metricId);
    }
  }

  updateBadgeMetric(metricId: string): void {
    if (
      metricId === BADGE_HIDDEN ||
      this.store.metrics().some((metric) => metric.id === metricId)
    ) {
      void this.saveQuickAction('badgeMetricId', metricId);
    }
  }

  updateBadgePeriod(period: string): void {
    if (isBadgePeriod(period)) {
      void this.saveQuickAction('badgePeriod', period);
    }
  }

  private async saveQuickAction<K extends keyof QuickActionSettings>(
    key: K,
    value: QuickActionSettings[K],
  ): Promise<void> {
    this.isSavingQuickActions.set(true);
    this.quickActionsError.set('');

    try {
      await this.chromeStorage.saveQuickAction(key, value);
      this.quickActions.update((settings) => settings && { ...settings, [key]: value });
    } catch {
      this.quickActionsError.set('Failed to save the setting.');
    } finally {
      this.isSavingQuickActions.set(false);
    }
  }

  exportData(): void {
    try {
      const blob = new Blob([JSON.stringify(this.store.exportData(), null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `applymeter-backup-${getLocalDateString(new Date())}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      this.toasts.show('Backup downloaded', { tone: 'success' });
    } catch {
      this.toasts.show('Could not export data', { tone: 'danger' });
    }
  }

  async onBackupFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (!file || this.isImporting()) {
      return;
    }

    this.isImporting.set(true);

    try {
      let data: unknown;

      try {
        data = JSON.parse(await file.text());
      } catch {
        throw new Error('The selected file is not valid JSON.');
      }

      const backup = parseBackup(data);

      if (!backup.ok) {
        throw new Error(backup.error);
      }

      const metrics = backup.state.metrics.filter((metric) => !metric.archived).length;
      const confirmed = await confirm(this.dialog, {
        title: 'Replace all data?',
        message: `“${file.name}” contains ${metrics} metrics and ${backup.state.events.length} recorded changes.`,
        details:
          'Everything currently in ApplyMeter will be replaced. Export a backup first if you might need it.',
        confirmLabel: 'Replace data',
        danger: true,
      });

      if (confirmed) {
        await this.store.importData(backup.state);
        this.toasts.show('Data imported', { tone: 'success' });
      }
    } catch (error) {
      this.toasts.show(error instanceof Error ? error.message : 'Could not import data', {
        tone: 'danger',
        duration: 6000,
      });
    } finally {
      this.isImporting.set(false);
    }
  }

  restoreMetric(metricId: string, name: string): void {
    this.store.restoreMetric(metricId);
    this.toasts.show(`“${name}” is back on the dashboard`, { tone: 'success' });
  }
}
