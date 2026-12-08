import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
} from '@angular/core';

let nextAnchorId = 0;

/**
 * Dropdown menu rendered in the top layer with the Popover API and placed
 * next to its trigger with CSS anchor positioning.
 *
 * ```html
 * <button appButton [appMenuTrigger]="menu">…</button>
 * <app-menu #menu><button appMenuItem>Edit</button></app-menu>
 * ```
 */
@Component({
  selector: 'app-menu',
  template: '<ng-content />',
  host: {
    class: 'menu',
    popover: 'auto',
    role: 'menu',
    '(toggle)': 'onToggle($event)',
    '(click)': 'onClick($event)',
    '(keydown)': 'onKeydown($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Menu {
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private trigger?: HTMLElement;

  attach(trigger: HTMLElement): void {
    const anchor = `--app-menu-${nextAnchorId++}`;

    this.trigger = trigger;
    trigger.style.setProperty('anchor-name', anchor);
    this.element.style.setProperty('position-anchor', anchor);
    (trigger as HTMLButtonElement).popoverTargetElement = this.element;
  }

  close(): void {
    if (this.element.matches(':popover-open')) {
      this.element.hidePopover();
    }
  }

  private items(): HTMLElement[] {
    return Array.from(
      this.element.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'),
    );
  }

  protected onToggle(event: Event): void {
    const open = (event as ToggleEvent).newState === 'open';

    this.trigger?.setAttribute('aria-expanded', String(open));

    if (open) {
      this.items()[0]?.focus();
    } else if (this.element.contains(document.activeElement)) {
      this.trigger?.focus();
    }
  }

  protected onClick(event: Event): void {
    if ((event.target as HTMLElement).closest('[role="menuitem"]')) {
      this.close();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    const items = this.items();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move = (offset: number) => items[(index + offset + items.length) % items.length]?.focus();

    switch (event.key) {
      case 'ArrowDown':
        move(1);
        break;
      case 'ArrowUp':
        move(-1);
        break;
      case 'Home':
        items[0]?.focus();
        break;
      case 'End':
        items.at(-1)?.focus();
        break;
      case 'Tab':
        this.close();
        return;
      default:
        return;
    }

    event.preventDefault();
  }
}

@Directive({
  selector: '[appMenuTrigger]',
  host: {
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
  },
})
export class MenuTrigger {
  readonly menu = input.required<Menu>({ alias: 'appMenuTrigger' });
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    effect(() => this.menu().attach(this.element));
  }
}

@Directive({
  selector: 'button[appMenuItem]',
  host: {
    class: 'menu__item',
    role: 'menuitem',
    type: 'button',
    '[class.menu__item--danger]': 'danger()',
    '[class.menu__item--active]': 'active()',
  },
})
export class MenuItem {
  readonly danger = input(false);
  readonly active = input(false);
}

export const MENU = [Menu, MenuTrigger, MenuItem] as const;
