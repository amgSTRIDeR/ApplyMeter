import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { Icon } from '../icon/icon';

export const METRIC_COLORS = [
  '#7657e8',
  '#4f7cff',
  '#0ea5b7',
  '#27a36a',
  '#86a91f',
  '#d49b28',
  '#ea7a2e',
  '#dc5a5a',
  '#de4f97',
  '#66708a',
];

/** Swatch radio group with a custom colour as the last option. */
@Component({
  selector: 'app-color-picker',
  imports: [Icon],
  template: `
    @for (color of colors(); track color) {
      <button
        type="button"
        role="radio"
        class="swatch"
        [style.--swatch]="color"
        [attr.aria-checked]="isSelected(color)"
        [attr.aria-label]="color"
        (click)="value.set(color)"
      >
        @if (isSelected(color)) {
          <app-icon name="check" [size]="14" />
        }
      </button>
    }

    <label
      class="swatch swatch--custom"
      title="Custom colour"
      [class.swatch--selected]="isCustom()"
      [style.--swatch]="isCustom() ? value() : null"
    >
      <input
        type="color"
        aria-label="Custom colour"
        [value]="value()"
        (input)="value.set($any($event.target).value)"
      />
      @if (isCustom()) {
        <app-icon name="check" [size]="14" />
      } @else {
        <app-icon name="plus" [size]="14" />
      }
    </label>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .swatch {
      position: relative;
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--swatch);
      color: #fff;
      cursor: pointer;
      --icon-stroke: 2.6;
      transition: transform 120ms var(--ease);

      &:hover {
        transform: scale(1.08);
      }

      &[aria-checked='true'],
      &.swatch--selected {
        box-shadow:
          0 0 0 2px var(--surface),
          0 0 0 4px var(--swatch);
      }
    }

    .swatch--custom {
      background: var(--swatch, conic-gradient(#f55, #fc4, #5d5, #4cf, #75f, #f5c, #f55));

      input {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
      }

      &:focus-within {
        box-shadow: var(--focus-ring);
      }
    }
  `,
  host: { role: 'radiogroup', '[attr.aria-label]': 'label()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorPicker {
  readonly value = model.required<string>();
  readonly colors = input<string[]>(METRIC_COLORS);
  readonly label = input('Colour');

  protected readonly isCustom = computed(
    () => !this.colors().some((color) => this.isSelected(color)),
  );

  protected isSelected(color: string): boolean {
    return color.toLowerCase() === this.value().toLowerCase();
  }
}
