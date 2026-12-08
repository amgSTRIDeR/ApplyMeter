import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  model,
} from '@angular/core';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  title?: string;
  /** Accessible name when the visible label is a symbol. */
  ariaLabel?: string;
}

/** Compact radio group rendered as a segmented control. */
@Component({
  selector: 'app-segmented',
  template: `
    @for (option of options(); track option.value) {
      <button
        type="button"
        role="radio"
        class="segmented__option"
        [attr.aria-checked]="option.value === value()"
        [attr.title]="option.title ?? null"
        [attr.aria-label]="option.ariaLabel ?? null"
        [tabindex]="option.value === value() ? 0 : -1"
        [disabled]="disabled()"
        (click)="select(option.value)"
      >
        {{ option.label }}
      </button>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      gap: 2px;
      padding: 2px;
      border-radius: var(--radius-sm);
      background: var(--surface-3);
    }

    .segmented__option {
      height: 24px;
      padding: 0 var(--segmented-padding, 9px);
      border: 0;
      border-radius: var(--radius-xs);
      background: none;
      color: var(--text-2);
      font-size: 12px;
      font-weight: 550;
      cursor: pointer;
      transition:
        background-color 120ms var(--ease),
        color 120ms var(--ease);

      &:hover:not([aria-checked='true']) {
        color: var(--text);
      }

      &[aria-checked='true'] {
        background: var(--surface);
        color: var(--text);
        box-shadow: var(--shadow-sm);
      }
    }
  `,
  host: {
    role: 'radiogroup',
    '[attr.aria-label]': 'label()',
    '(keydown)': 'onKeydown($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Segmented<T extends string = string> {
  readonly options = input.required<readonly SegmentedOption<T>[]>();
  readonly value = model.required<T>();
  readonly label = input.required<string>();
  readonly disabled = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  select(value: T): void {
    this.value.set(value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];

    if (!step) {
      return;
    }

    event.preventDefault();
    const options = this.options();
    const index = options.findIndex((option) => option.value === this.value());
    const next = (index + step + options.length) % options.length;

    this.select(options[next].value);
    this.host.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }
}
