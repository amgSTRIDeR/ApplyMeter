import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { iconLayers, resolveIcon } from './icons';

/**
 * Renders an icon from the ApplyMeter set. Size and stroke follow the
 * `--icon-size` / `--icon-stroke` custom properties unless `size` is set.
 * Decorative by default; pass `label` to expose it to assistive tech.
 */
@Component({
  selector: 'app-icon',
  template: `
    <svg viewBox="0 0 24 24" focusable="false">
      @for (path of layers(); track $index) {
        <path [attr.d]="path.d" [attr.class]="'icon__' + path.layer" />
      }
    </svg>
  `,
  host: {
    class: 'icon',
    '[style.--icon-size]': 'size() ? size() + "px" : null',
    '[attr.role]': 'label() ? "img" : null',
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': 'label() ? null : "true"',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  readonly name = input.required<string>();
  readonly size = input<number>();
  readonly label = input<string>();

  protected readonly layers = computed(() => iconLayers(resolveIcon(this.name())));
}
