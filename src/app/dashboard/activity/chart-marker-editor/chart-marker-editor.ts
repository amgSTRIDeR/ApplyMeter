import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import {
  DEFAULT_CHART_MARKER_COLOR,
  MARKER_DESCRIPTION_MAX_LENGTH,
} from '../../dashboard.defaults';
import type { ChartMarker, ChartMarkerData } from '../../dashboard.models';
import { getLocalDateString, parseLocalDate } from '../../date-utils';
import { Button } from '../../../ui/button/button';
import { ColorPicker } from '../../../ui/color-picker/color-picker';
import { DIALOG_DATA, DialogRef } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';

export type ChartMarkerEditorResult =
  { action: 'save'; marker: ChartMarkerData } | { action: 'delete' };

export interface ChartMarkerEditorData {
  marker: ChartMarker | null;
}

const NOTE_COLORS = [
  '#d49b28',
  '#ea7a2e',
  '#dc5a5a',
  '#de4f97',
  '#7657e8',
  '#4f7cff',
  '#27a36a',
  '#66708a',
];

@Component({
  selector: 'app-chart-marker-editor',
  imports: [Button, ColorPicker, Icon],
  template: `
    <form (submit)="$event.preventDefault(); save()">
      <div class="dialog__header">
        <h2>{{ marker ? 'Edit note' : 'New note' }}</h2>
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
        <p>Notes mark events on the activity chart — for example, when you updated your CV.</p>

        <label class="field">
          <span class="field__label">What happened</span>
          <input
            class="input"
            autocomplete="off"
            placeholder="e.g. Updated CV"
            autofocus
            [maxLength]="maxLength"
            [value]="description()"
            (input)="description.set($any($event.target).value)"
          />
        </label>

        <label class="field">
          <span class="field__label">Date</span>
          <input
            class="input"
            type="date"
            [max]="today"
            [value]="date()"
            [attr.aria-invalid]="!dateValid()"
            (input)="date.set($any($event.target).value)"
          />
          @if (!dateValid()) {
            <span class="field__error">Pick a date that is not in the future.</span>
          }
        </label>

        <div class="field">
          <span class="field__label">Colour</span>
          <app-color-picker [(value)]="color" [colors]="colors" />
        </div>
      </div>

      <div class="dialog__footer">
        @if (marker) {
          <button appButton="danger-ghost" type="button" (click)="ref.close({ action: 'delete' })">
            <app-icon name="trash" [size]="16" />
            Delete
          </button>
          <span class="spacer"></span>
        }
        <button appButton="secondary" type="button" (click)="ref.close()">Cancel</button>
        <button appButton="primary" type="submit" [disabled]="!canSave()">
          {{ marker ? 'Save' : 'Add note' }}
        </button>
      </div>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartMarkerEditor {
  readonly ref = inject<DialogRef<ChartMarkerEditorResult>>(DialogRef);
  readonly marker = inject<ChartMarkerEditorData>(DIALOG_DATA).marker;

  readonly today = getLocalDateString(new Date());
  readonly maxLength = MARKER_DESCRIPTION_MAX_LENGTH;
  readonly colors = NOTE_COLORS;

  readonly date = signal(this.marker?.date ?? this.today);
  readonly description = signal(this.marker?.description ?? '');
  readonly color = signal(this.marker?.color ?? DEFAULT_CHART_MARKER_COLOR);

  readonly dateValid = computed(() => !!parseLocalDate(this.date()) && this.date() <= this.today);
  readonly canSave = computed(() => this.dateValid() && this.description().trim().length > 0);

  save(): void {
    if (this.canSave()) {
      this.ref.close({
        action: 'save',
        marker: { date: this.date(), description: this.description().trim(), color: this.color() },
      });
    }
  }
}
