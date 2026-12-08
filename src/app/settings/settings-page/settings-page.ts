import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { BADGE_PERIODS, PERIOD_LABELS, isBadgePeriod } from '../../dashboard/dashboard.models';
import { DashboardStore } from '../../dashboard/dashboard.store';
import { getLocalDateString } from '../../dashboard/date-utils';
import { BackupImport, isToolbarPopup, openImportWindow } from '../backup-import';
import { ChromeStorage } from '../../persistence/chrome-storage';
import { Button } from '../../ui/button/button';
import { Icon } from '../../ui/icon/icon';
import { Toasts } from '../../ui/toast/toast';
import {
  BADGE_HIDDEN,
  QUICK_NONE,
  HOTKEY_COMMAND,
  resolveBadgeMetric,
  resolveQuickMetric,
  type QuickActionSettings,
} from '../../persistence/storage-keys';

/** Opened in a new tab; the extension itself sends nothing. */
const SUPPORT_URL = 'https://amgstrider.github.io/support/';
const AUTHOR_URL = 'https://github.com/amgSTRIDeR';

const deletedFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Badge select value: show the quick metric (stored as null). */
const FOLLOW_QUICK = '__quick';

@Component({
  selector: 'app-settings-page',
  imports: [Button, Icon],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  readonly store = inject(DashboardStore);
  private readonly chromeStorage = inject(ChromeStorage);
  private readonly toasts = inject(Toasts);
  readonly supportUrl = SUPPORT_URL;
  readonly authorUrl = AUTHOR_URL;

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
  /** In the popup, Import opens a separate window (see `startImport`). */
  readonly inPopup = isToolbarPopup();
  private readonly backupFile = viewChild<ElementRef<HTMLInputElement>>('backupFile');
  private readonly backupImport = inject(BackupImport);

  /** Shortcut split into keys for display, e.g. ['Ctrl', 'Shift', 'Y']. */
  readonly shortcutKeys = computed(() => {
    const shortcut = this.shortcut();
    return shortcut && shortcut !== 'Not assigned' ? shortcut.split('+') : [];
  });

  readonly quickActionsDisabled = computed(
    () => !this.quickActions() || this.isSavingQuickActions(),
  );

  /** Metric actually used by quick increments (with fallback applied). */
  /** Select value: a metric id or `QUICK_NONE`. */
  readonly hotkeyMetricId = computed(() => {
    const configured = this.quickActions()?.hotkeyMetricId ?? null;
    return configured === QUICK_NONE
      ? QUICK_NONE
      : (resolveQuickMetric(configured, this.store.metrics())?.id ?? QUICK_NONE);
  });

  readonly quickNone = QUICK_NONE;
  readonly hasQuickMetric = computed(() => this.hotkeyMetricId() !== QUICK_NONE);

  /** Select value for the badge: a metric id, `BADGE_HIDDEN` or `FOLLOW_QUICK`. */
  readonly badgeMetricId = computed(() => {
    const settings = this.quickActions();

    if (!settings) {
      return '';
    }
    if (settings.badgeMetricId === BADGE_HIDDEN) {
      return BADGE_HIDDEN;
    }
    return this.store.metrics().some((metric) => metric.id === settings.badgeMetricId)
      ? settings.badgeMetricId!
      : FOLLOW_QUICK;
  });

  readonly followQuick = FOLLOW_QUICK;

  /** Name of the metric the quick actions use, for the "Quick metric" option. */
  readonly quickMetricName = computed(
    () =>
      resolveBadgeMetric(null, this.store.metrics(), this.quickActions()?.hotkeyMetricId ?? null)
        ?.name ?? '',
  );

  constructor() {
    void this.loadQuickActions();
    void this.loadShortcut();
  }

  /** Opens the file picker, or a small import window when in the popup. */
  async startImport(): Promise<void> {
    if (this.inPopup) {
      await openImportWindow();
      window.close();
      return;
    }

    this.backupFile()?.nativeElement.click();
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

  async updateHotkeyMetric(metricId: string): Promise<void> {
    if (metricId === QUICK_NONE) {
      // Nothing to add to: the toolbar click opens the dashboard again.
      if (this.quickActions()?.toolbarAction === 'increment-metric') {
        await this.saveQuickAction('toolbarAction', 'open-widget');
      }
      await this.saveQuickAction('hotkeyMetricId', QUICK_NONE);
    } else if (this.store.metrics().some((metric) => metric.id === metricId)) {
      await this.saveQuickAction('hotkeyMetricId', metricId);
    }
  }

  updateBadgeMetric(metricId: string): void {
    if (metricId === FOLLOW_QUICK) {
      void this.saveQuickAction('badgeMetricId', null);
    } else if (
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
      await this.backupImport.importFile(file);
    } finally {
      this.isImporting.set(false);
    }
  }

  /** "Dec 8, 2026, 14:32" in the user's locale. */
  formatDeleted(iso: string): string {
    return deletedFormat.format(new Date(iso));
  }

  restoreMetric(metricId: string, name: string): void {
    this.store.restoreMetric(metricId);
    this.toasts.show(`“${name}” is back on the dashboard`, { tone: 'success' });
  }
}
