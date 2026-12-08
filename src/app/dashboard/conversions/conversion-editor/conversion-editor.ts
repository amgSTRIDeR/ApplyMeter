import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import type { Conversion, ConversionData, Metric } from '../../dashboard.models';
import { Button } from '../../../ui/button/button';
import { DIALOG_DATA, DialogRef } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';

export interface ConversionEditorData {
  conversion: Conversion | null;
  metrics: Metric[];
  existingConversions: Conversion[];
}

@Component({
  selector: 'app-conversion-editor',
  imports: [Button, Icon],
  template: `
    <form (submit)="$event.preventDefault(); save()">
      <div class="dialog__header">
        <h2>{{ data.conversion ? 'Edit conversion' : 'New conversion' }}</h2>
        <button
          appButton
          size="sm"
          type="button"
          [iconOnly]="true"
          aria-label="Close"
          (click)="ref.close()"
        >
          <app-icon name="x" />
        </button>
      </div>

      <div class="dialog__body">
        <p>
          Shows how often one step leads to the next, e.g. applications that turn into interviews.
        </p>

        <div class="pair">
          <label class="field">
            <span class="field__label">From</span>
            <select class="select" (change)="from.set($any($event.target).value)">
              <option value="" disabled [selected]="!from()">Select metric</option>
              @for (metric of data.metrics; track metric.id) {
                <option [value]="metric.id" [selected]="metric.id === from()">
                  {{ metric.name }}
                </option>
              }
            </select>
          </label>

          <app-icon class="pair__arrow" name="arrow-right" />

          <label class="field">
            <span class="field__label">To</span>
            <select class="select" (change)="to.set($any($event.target).value)">
              <option value="" disabled [selected]="!to()">Select metric</option>
              @for (metric of data.metrics; track metric.id) {
                <option [value]="metric.id" [selected]="metric.id === to()">
                  {{ metric.name }}
                </option>
              }
            </select>
          </label>
        </div>

        @if (error(); as error) {
          <p class="field__error" role="alert">{{ error }}</p>
        }
      </div>

      <div class="dialog__footer">
        <button appButton="secondary" type="button" (click)="ref.close()">Cancel</button>
        <button appButton="primary" type="submit" [disabled]="!canSave()">
          {{ data.conversion ? 'Save' : 'Add conversion' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .pair {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: end;
      gap: 10px;
    }

    .pair__arrow {
      margin-bottom: 9px;
      color: var(--text-3);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversionEditor {
  readonly data = inject<ConversionEditorData>(DIALOG_DATA);
  readonly ref = inject<DialogRef<ConversionData>>(DialogRef);

  readonly from = signal(this.data.conversion?.fromMetricId ?? this.data.metrics[0]?.id ?? '');
  readonly to = signal(this.data.conversion?.toMetricId ?? this.data.metrics[1]?.id ?? '');

  readonly error = computed(() => {
    const from = this.from();
    const to = this.to();

    if (from && from === to) {
      return 'Choose two different metrics.';
    }

    const duplicate = this.data.existingConversions.some(
      (item) =>
        item.id !== this.data.conversion?.id &&
        item.fromMetricId === from &&
        item.toMetricId === to,
    );

    return duplicate ? 'This conversion already exists.' : null;
  });

  readonly canSave = computed(() => !!this.from() && !!this.to() && !this.error());

  save(): void {
    if (this.canSave()) {
      this.ref.close({ fromMetricId: this.from(), toMetricId: this.to() });
    }
  }
}
