import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { Button } from '../button/button';
import { Icon } from '../icon/icon';
import { Dialog, DIALOG_DATA, DialogRef } from './dialog';

export interface ConfirmOptions {
  title: string;
  message: string;
  details?: string;
  confirmLabel?: string;
  danger?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [Button, Icon],
  template: `
    <div class="dialog__header">
      <h2>{{ data.title }}</h2>
      <button appButton size="sm" [iconOnly]="true" aria-label="Close" (click)="ref.close(false)">
        <app-icon name="x" />
      </button>
    </div>

    <div class="dialog__body">
      <p>{{ data.message }}</p>
      @if (data.details) {
        <p class="muted">{{ data.details }}</p>
      }
    </div>

    <div class="dialog__footer">
      <button appButton="secondary" type="button" (click)="ref.close(false)">Cancel</button>
      <button
        type="button"
        [appButton]="data.danger ? 'danger' : 'primary'"
        autofocus
        (click)="ref.close(true)"
      >
        {{ data.confirmLabel ?? 'Confirm' }}
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly data = inject<ConfirmOptions>(DIALOG_DATA);
  readonly ref = inject<DialogRef<boolean>>(DialogRef);
}

/** Asks for confirmation; resolves to true only if the user confirmed. */
export async function confirm(dialog: Dialog, options: ConfirmOptions): Promise<boolean> {
  const ref = dialog.open<ConfirmDialog, ConfirmOptions, boolean>(ConfirmDialog, {
    data: options,
    width: 380,
  });

  return (await ref.closed) === true;
}
