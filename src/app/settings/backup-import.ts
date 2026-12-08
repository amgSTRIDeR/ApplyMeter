import { Injectable, inject } from '@angular/core';

import { DashboardStore } from '../dashboard/dashboard.store';
import { parseBackup } from '../persistence/state-normalizer';
import { POPUP_PAGE } from '../persistence/storage-keys';
import { confirm } from '../ui/dialog/confirm-dialog';
import { Dialog } from '../ui/dialog/dialog';
import { Toasts } from '../ui/toast/toast';

export type ImportResult = 'imported' | 'cancelled' | 'failed';

export const IMPORT_ROUTE = 'import';
const IMPORT_WINDOW = { width: 460, height: 440 };

/**
 * True inside the toolbar popup. The popup closes as soon as it loses focus,
 * which the native file picker always causes, so imports run elsewhere.
 */
export function isToolbarPopup(): boolean {
  try {
    return chrome.extension?.getViews?.({ type: 'popup' }).includes(window) ?? false;
  } catch {
    return false;
  }
}

/** Opens the small "Import backup" window (a tab if windows are unavailable). */
export async function openImportWindow(): Promise<void> {
  const url = chrome.runtime.getURL(`${POPUP_PAGE}#/${IMPORT_ROUTE}`);

  try {
    await chrome.windows.create({ url, type: 'popup', focused: true, ...IMPORT_WINDOW });
  } catch {
    await chrome.tabs.create({ url });
  }
}

const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

/** Reads, validates and (after confirmation) imports a backup file. */
@Injectable({ providedIn: 'root' })
export class BackupImport {
  private readonly store = inject(DashboardStore);
  private readonly dialog = inject(Dialog);
  private readonly toasts = inject(Toasts);

  async importFile(file: File): Promise<ImportResult> {
    try {
      // chrome.storage.local holds at most 10 MB, and real backups are far
      // smaller; refuse anything bigger before reading it into memory.
      if (file.size > MAX_BACKUP_BYTES) {
        throw new Error('The selected file is too large to be an ApplyMeter backup.');
      }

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

      if (!confirmed) {
        return 'cancelled';
      }

      await this.store.importData(backup.state);
      this.toasts.show('Data imported', { tone: 'success' });
      return 'imported';
    } catch (error) {
      this.toasts.show(error instanceof Error ? error.message : 'Could not import data', {
        tone: 'danger',
        duration: 6000,
      });
      return 'failed';
    }
  }
}
