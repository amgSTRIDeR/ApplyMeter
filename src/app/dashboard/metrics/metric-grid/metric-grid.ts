import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  CdkDrag,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDropList,
  type CdkDragDrop,
} from '@angular/cdk/drag-drop';

import { PERIOD_LABELS, type Metric, type MetricData } from '../../dashboard.models';
import { DashboardStore } from '../../dashboard.store';
import { Button } from '../../../ui/button/button';
import { confirm } from '../../../ui/dialog/confirm-dialog';
import { Dialog } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';
import { Toasts } from '../../../ui/toast/toast';
import { MetricCard } from '../metric-card/metric-card';
import { MetricEditor, type MetricEditorData } from '../metric-editor/metric-editor';
import { openTemplatePicker } from '../template-picker/template-picker';

/** Metrics reachable with the digit keys 1–9. */
const MAX_SHORTCUTS = 9;

@Component({
  selector: 'app-metric-grid',
  imports: [MetricCard, CdkDrag, CdkDragHandle, CdkDragPlaceholder, CdkDropList, Button, Icon],
  templateUrl: './metric-grid.html',
  styleUrl: './metric-grid.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricGrid {
  readonly store = inject(DashboardStore);
  private readonly dialog = inject(Dialog);
  private readonly toasts = inject(Toasts);

  readonly periodLabel = computed(() => PERIOD_LABELS[this.store.metricsPeriod()]);

  shortcutFor(index: number): string | null {
    return index < MAX_SHORTCUTS ? String(index + 1) : null;
  }

  onDrop(event: CdkDragDrop<unknown>): void {
    this.store.reorderMetrics(event.previousIndex, event.currentIndex);
  }

  /** Digit keys increment the metric at that position. */
  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target;

    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.repeat ||
      (target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable], dialog, [popover]')) ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }

    const index = Number(event.key) - 1;
    const metric = Number.isInteger(index) ? this.store.metrics()[index] : undefined;

    if (metric && index < MAX_SHORTCUTS) {
      event.preventDefault();
      this.store.incrementMetric(metric.id);
    }
  }

  openTemplates(): void {
    void openTemplatePicker(this.dialog);
  }

  async addMetric(): Promise<void> {
    const result = await this.openEditor(null);

    if (result) {
      this.store.addMetric(result);
    }
  }

  async editMetric(metric: Metric): Promise<void> {
    const result = await this.openEditor(metric);

    if (result) {
      this.store.updateMetric(metric.id, result);
    }
  }

  async deleteMetric(metric: Metric): Promise<void> {
    const hasConversions = this.store
      .conversions()
      .some((item) => item.fromMetricId === metric.id || item.toMetricId === metric.id);

    const confirmed = await confirm(this.dialog, {
      title: `Delete “${metric.name}”?`,
      message:
        'The metric disappears from the dashboard. Its history is kept, and you can restore it in Settings.',
      details: hasConversions ? 'Conversions that use this metric will be removed.' : undefined,
      confirmLabel: 'Delete metric',
      danger: true,
    });

    if (confirmed) {
      this.store.archiveMetric(metric.id);
      this.toasts.show(`“${metric.name}” deleted`, {
        action: { label: 'Undo', run: () => this.store.restoreMetric(metric.id) },
      });
    }
  }

  private openEditor(metric: Metric | null): Promise<MetricData | undefined> {
    return this.dialog.open<MetricEditor, MetricEditorData, MetricData>(MetricEditor, {
      data: { metric },
      width: 420,
    }).closed;
  }
}
