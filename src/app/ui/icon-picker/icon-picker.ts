import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { Icon } from '../icon/icon';
import { METRIC_ICONS } from '../icon/icons';

/** Grid of metric icons; arrow keys move between them. */
@Component({
  selector: 'app-icon-picker',
  imports: [Icon],
  template: `
    @for (icon of icons; track icon.name) {
      <button
        type="button"
        role="radio"
        class="option"
        [attr.aria-checked]="icon.name === value()"
        [attr.aria-label]="icon.label"
        [title]="icon.label"
        [tabindex]="icon.name === value() ? 0 : -1"
        (click)="value.set(icon.name)"
        (keydown)="onKeydown($event, $index)"
      >
        <app-icon [name]="icon.name" />
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 4px;
    }

    .option {
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      padding: 0;
      border: 1px solid transparent;
      border-radius: var(--radius-sm);
      background: var(--surface-2);
      color: var(--text-2);
      cursor: pointer;
      transition:
        background-color 120ms var(--ease),
        color 120ms var(--ease);

      &:hover {
        background: var(--surface-3);
        color: var(--text);
      }

      &[aria-checked='true'] {
        border-color: var(--tint);
        background: color-mix(in srgb, var(--tint) 14%, var(--surface));
        color: var(--tint);
      }
    }
  `,
  host: {
    role: 'radiogroup',
    'aria-label': 'Icon',
    '[style.--tint]': 'color()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconPicker {
  readonly value = model.required<string>();
  readonly color = input('var(--accent)');

  protected readonly icons = METRIC_ICONS;

  protected onKeydown(event: KeyboardEvent, index: number): void {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 10, ArrowUp: -10 }[event.key];

    if (!step) {
      return;
    }

    event.preventDefault();
    const next = (index + step + this.icons.length) % this.icons.length;
    const target = (event.currentTarget as HTMLElement).parentElement?.children[next];

    this.value.set(this.icons[next].name);
    (target as HTMLElement | undefined)?.focus();
  }
}
