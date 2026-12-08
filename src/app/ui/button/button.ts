import { Directive, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost';

/**
 * Styles a native button or link. Usage:
 * `<button appButton="primary" size="sm" [iconOnly]="true">`.
 */
@Directive({
  selector: 'button[appButton], a[appButton]',
  host: {
    class: 'btn',
    '[class.btn--primary]': 'variant() === "primary"',
    '[class.btn--secondary]': 'variant() === "secondary"',
    '[class.btn--ghost]': 'variant() === "ghost" || !variant()',
    '[class.btn--danger]': 'variant() === "danger"',
    '[class.btn--danger-ghost]': 'variant() === "danger-ghost"',
    '[class.btn--sm]': 'size() === "sm"',
    '[class.btn--icon]': 'iconOnly()',
  },
})
export class Button {
  readonly variant = input<ButtonVariant | ''>('', { alias: 'appButton' });
  readonly size = input<'sm' | 'md'>('md');
  readonly iconOnly = input(false);
}
