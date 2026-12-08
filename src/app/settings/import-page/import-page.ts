import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { DashboardStore } from '../../dashboard/dashboard.store';
import { Button } from '../../ui/button/button';
import { Icon } from '../../ui/icon/icon';
import { Toaster } from '../../ui/toast/toast';
import { BackupImport } from '../backup-import';

/** How long the "done" state stays before the window closes itself. */
const CLOSE_DELAY_MS = 1600;

/**
 * Standalone "Import backup" window. The toolbar popup cannot keep a file
 * picker open, so it opens this small window instead.
 */
@Component({
  selector: 'app-import-page',
  imports: [Button, Icon, Toaster],
  templateUrl: './import-page.html',
  styleUrl: './import-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportPage {
  readonly store = inject(DashboardStore);
  private readonly backupImport = inject(BackupImport);

  readonly status = signal<'idle' | 'busy' | 'done'>('idle');
  readonly dragging = signal(false);

  constructor() {
    document.title = 'Import backup — ApplyMeter';
    document.documentElement.classList.add('fluid');
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    await this.importFile(file);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragging.set(false);
    await this.importFile(event.dataTransfer?.files[0]);
  }

  close(): void {
    window.close();
  }

  private async importFile(file: File | undefined): Promise<void> {
    if (!file || this.status() !== 'idle') {
      return;
    }

    this.status.set('busy');
    const result = await this.backupImport.importFile(file);

    if (result === 'imported') {
      this.status.set('done');
      setTimeout(() => this.close(), CLOSE_DELAY_MS);
    } else {
      this.status.set('idle');
    }
  }
}
