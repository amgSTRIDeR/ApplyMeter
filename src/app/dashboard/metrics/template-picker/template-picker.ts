import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { DashboardStore } from '../../dashboard.store';
import { METRIC_TEMPLATES, type MetricTemplate } from '../../metric-templates';
import { Button } from '../../../ui/button/button';
import { Dialog, DialogRef } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';
import { Toasts } from '../../../ui/toast/toast';

/** Opens the template gallery; it applies the choice itself. */
export function openTemplatePicker(dialog: Dialog): Promise<unknown> {
  return dialog.open(TemplatePicker, { width: 560 }).closed;
}

@Component({
  selector: 'app-template-picker',
  imports: [Button, Icon],
  templateUrl: './template-picker.html',
  styleUrl: './template-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplatePicker {
  readonly ref = inject(DialogRef);
  private readonly store = inject(DashboardStore);
  private readonly toasts = inject(Toasts);

  readonly templates = METRIC_TEMPLATES;
  readonly selectedId = signal(METRIC_TEMPLATES[0].id);

  /** Names of active metrics, to mark template metrics that already exist. */
  private readonly existingNames = computed(
    () => new Set(this.store.metrics().map((metric) => metric.name.trim().toLocaleLowerCase())),
  );

  readonly selected = computed(
    () => this.templates.find((item) => item.id === this.selectedId()) ?? this.templates[0],
  );

  readonly newCount = computed(() => this.countNew(this.selected()));

  countNew(template: MetricTemplate): number {
    return template.metrics.filter((metric) => !this.exists(metric.name)).length;
  }

  exists(name: string): boolean {
    return this.existingNames().has(name.trim().toLocaleLowerCase());
  }

  metricName(template: MetricTemplate, key: string): string {
    return template.metrics.find((metric) => metric.key === key)?.name ?? key;
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];

    if (step) {
      event.preventDefault();
      const next = (index + step + this.templates.length) % this.templates.length;
      this.selectedId.set(this.templates[next].id);
      const options = (event.currentTarget as HTMLElement).parentElement?.children;
      (options?.[next] as HTMLElement | undefined)?.focus();
    }
  }

  apply(): void {
    const template = this.selected();
    const plan = this.store.applyTemplate(template);

    this.ref.close();

    if (!plan) {
      return;
    }

    const parts = [
      plan.metrics.length && `${plan.metrics.length} metric${plan.metrics.length === 1 ? '' : 's'}`,
      plan.conversions.length &&
        `${plan.conversions.length} conversion${plan.conversions.length === 1 ? '' : 's'}`,
    ].filter(Boolean);

    this.toasts.show(`${template.name}: added ${parts.join(' and ')}`, {
      tone: 'success',
      action: { label: 'Undo', run: () => this.store.revertTemplate(plan) },
    });
  }
}
