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
import { QuickActionsStore } from '../../dashboard/quick-actions.store';
import { Button } from '../../ui/button/button';
import { Icon } from '../../ui/icon/icon';
import { Toasts } from '../../ui/toast/toast';
import { BADGE_HIDDEN, QUICK_NONE, type QuickActionSettings } from '../../persistence/storage-keys';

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
  private readonly toasts = inject(Toasts);
  readonly supportUrl = SUPPORT_URL;
  readonly authorUrl = AUTHOR_URL;

  readonly version = globalThis.chrome?.runtime?.getManifest?.().version ?? '';

  readonly badgeHidden = BADGE_HIDDEN;
  readonly badgePeriods = BADGE_PERIODS;
  readonly periodLabels = PERIOD_LABELS;

  private readonly quick = inject(QuickActionsStore);
  readonly quickActions = this.quick.settings;
  readonly isSavingQuickActions = signal(false);
  private readonly saveFailed = signal(false);
  readonly quickActionsError = computed(() =>
    this.quick.loadFailed()
      ? 'Failed to load quick action settings.'
      : this.saveFailed()
        ? 'Failed to save the setting.'
        : '',
  );
  /** Shown as text when it is not a key combination ('…' while loading). */
  readonly shortcut = computed(() => {
    const shortcut = this.quick.shortcut();
    return shortcut === '' ? 'Not assigned' : shortcut;
  });
  private readonly openShortcutsFailed = signal(false);
  readonly shortcutError = computed(() =>
    this.openShortcutsFailed()
      ? 'Open chrome://extensions/shortcuts to change the shortcut.'
      : this.quick.shortcutFailed()
        ? 'Could not read keyboard shortcuts.'
        : '',
  );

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

  /** Select value: the metric quick increments use, or `QUICK_NONE`. */
  readonly hotkeyMetricId = computed(() => this.quick.quickMetric()?.id ?? QUICK_NONE);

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
  readonly quickMetricName = computed(() => this.quick.quickMetric()?.name ?? '');

  /** Opens the file picker, or a small import window when in the popup. */
  async startImport(): Promise<void> {
    if (this.inPopup) {
      await openImportWindow();
      window.close();
      return;
    }

    this.backupFile()?.nativeElement.click();
  }

  async openShortcutSettings(): Promise<void> {
    // chrome:// links cannot be followed from extension pages directly.
    try {
      await chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    } catch {
      this.openShortcutsFailed.set(true);
    }
  }

  updateToolbarAction(value: string): void {
    if (value === 'open-widget' || value === 'increment-metric') {
      void this.saveQuickAction('toolbarAction', value);
    }
  }

  updateHotkeyMetric(metricId: string): void {
    if (metricId === QUICK_NONE || this.store.metrics().some((metric) => metric.id === metricId)) {
      void this.saving(() => this.quick.setQuickMetric(metricId));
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

  private saveQuickAction<K extends keyof QuickActionSettings>(
    key: K,
    value: QuickActionSettings[K],
  ): Promise<void> {
    return this.saving(() => this.quick.save(key, value));
  }

  private async saving(save: () => Promise<void>): Promise<void> {
    this.isSavingQuickActions.set(true);
    this.saveFailed.set(false);

    try {
      await save();
    } catch {
      this.saveFailed.set(true);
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
