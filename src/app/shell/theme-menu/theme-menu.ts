import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { Button } from '../../ui/button/button';
import { Icon } from '../../ui/icon/icon';
import type { IconName } from '../../ui/icon/icons';
import { MENU } from '../../ui/menu/menu';
import { Theme, type ThemePreference } from '../../ui/theme/theme';

const OPTIONS: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

/** Header button that shows the current theme and lets the user switch it. */
@Component({
  selector: 'app-theme-menu',
  imports: [Button, Icon, ...MENU],
  template: `
    <button
      appButton
      type="button"
      [iconOnly]="true"
      [appMenuTrigger]="menu"
      [attr.aria-label]="'Theme: ' + current().label"
      [title]="'Theme: ' + current().label"
    >
      <app-icon [name]="current().icon" />
    </button>

    <app-menu #menu>
      @for (option of options; track option.value) {
        <button
          appMenuItem
          [active]="option.value === theme.preference()"
          [attr.aria-current]="option.value === theme.preference() || null"
          (click)="theme.set(option.value)"
        >
          <app-icon [name]="option.icon" />
          <span class="label">{{ option.label }}</span>
          @if (option.value === theme.preference()) {
            <app-icon class="check" name="check" />
          }
        </button>
      }
    </app-menu>
  `,
  styles: `
    :host {
      display: contents;
    }

    .label {
      flex: 1;
    }

    .check {
      color: var(--accent) !important;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeMenu {
  readonly theme = inject(Theme);
  readonly options = OPTIONS;

  readonly current = computed(
    () => OPTIONS.find((option) => option.value === this.theme.preference()) ?? OPTIONS[0],
  );
}
