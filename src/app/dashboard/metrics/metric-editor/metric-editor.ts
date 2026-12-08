import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import {
  DEFAULT_METRIC_COLOR,
  DEFAULT_METRIC_ICON,
  METRIC_NAME_MAX_LENGTH,
} from '../../dashboard.defaults';
import type { Metric, MetricData } from '../../dashboard.models';
import { Button } from '../../../ui/button/button';
import { ColorPicker } from '../../../ui/color-picker/color-picker';
import { DIALOG_DATA, DialogRef } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';
import { IconPicker } from '../../../ui/icon-picker/icon-picker';

export interface MetricEditorData {
  metric: Metric | null;
}

@Component({
  selector: 'app-metric-editor',
  imports: [Button, ColorPicker, Icon, IconPicker],
  template: `
    <form (submit)="$event.preventDefault(); save()">
      <div class="dialog__header">
        <h2>{{ metric ? 'Edit metric' : 'New metric' }}</h2>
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
        <div class="preview" [style.--metric]="color()">
          <span class="preview__icon"><app-icon [name]="icon()" /></span>
          <span class="preview__name">{{ name().trim() || 'Metric name' }}</span>
        </div>

        <label class="field">
          <span class="field__label">Name</span>
          <input
            class="input"
            autocomplete="off"
            placeholder="e.g. Applications"
            autofocus
            [maxLength]="maxLength"
            [value]="name()"
            [attr.aria-invalid]="showError()"
            (input)="name.set($any($event.target).value)"
            (blur)="touched.set(true)"
          />
          @if (showError()) {
            <span class="field__error">Enter a name for the metric.</span>
          } @else {
            <span class="field__hint">{{ name().length }}/{{ maxLength }}</span>
          }
        </label>

        <div class="field">
          <span class="field__label">Icon</span>
          <app-icon-picker [(value)]="icon" [color]="color()" />
        </div>

        <div class="field">
          <span class="field__label">Colour</span>
          <app-color-picker [(value)]="color" />
        </div>
      </div>

      <div class="dialog__footer">
        <button appButton="secondary" type="button" (click)="ref.close()">Cancel</button>
        <button appButton="primary" type="submit">
          {{ metric ? 'Save' : 'Add metric' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .preview {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: var(--radius);
      background: color-mix(in srgb, var(--metric) 8%, var(--surface-2));
      color: var(--text);
      font-weight: 600;
    }

    .preview__icon {
      display: grid;
      place-items: center;
      width: 30px;
      height: 30px;
      border-radius: 9px;
      background: var(--metric);
      color: #fff;
      --icon-size: 17px;
    }

    .field__hint {
      align-self: flex-end;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricEditor {
  readonly ref = inject<DialogRef<MetricData>>(DialogRef);
  readonly metric = inject<MetricEditorData>(DIALOG_DATA).metric;
  readonly maxLength = METRIC_NAME_MAX_LENGTH;

  readonly name = signal(this.metric?.name ?? '');
  readonly icon = signal(this.metric?.icon ?? DEFAULT_METRIC_ICON);
  readonly color = signal(this.metric?.color ?? DEFAULT_METRIC_COLOR);
  readonly touched = signal(false);

  readonly showError = computed(() => this.touched() && !this.name().trim());

  save(): void {
    const name = this.name().trim();

    if (!name) {
      this.touched.set(true);
      return;
    }

    this.ref.close({ name, icon: this.icon(), color: this.color() });
  }
}
