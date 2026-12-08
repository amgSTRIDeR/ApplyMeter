import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CdkDrag, CdkDragHandle, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';

import type { ConversionRow } from '../../dashboard.aggregations';
import type { Conversion, ConversionData } from '../../dashboard.models';
import { DashboardStore } from '../../dashboard.store';
import { Button } from '../../../ui/button/button';
import { Dialog } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';
import { MENU } from '../../../ui/menu/menu';
import { Segmented } from '../../../ui/segmented/segmented';
import { Toasts } from '../../../ui/toast/toast';
import { CONVERSION_PERIOD_OPTIONS } from '../../period-options';
import {
  ConversionEditor,
  type ConversionEditorData,
} from '../conversion-editor/conversion-editor';

@Component({
  selector: 'app-conversion-panel',
  imports: [CdkDrag, CdkDragHandle, CdkDropList, Button, Icon, Segmented, ...MENU],
  templateUrl: './conversion-panel.html',
  styleUrl: './conversion-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversionPanel {
  readonly store = inject(DashboardStore);
  private readonly dialog = inject(Dialog);
  private readonly toasts = inject(Toasts);
  readonly periodOptions = CONVERSION_PERIOD_OPTIONS;

  async openEditor(conversion: Conversion | null = null): Promise<void> {
    const result = await this.dialog.open<ConversionEditor, ConversionEditorData, ConversionData>(
      ConversionEditor,
      {
        data: {
          conversion,
          metrics: this.store.metrics(),
          existingConversions: this.store.conversions(),
        },
        width: 440,
      },
    ).closed;

    if (!result) {
      return;
    }

    if (conversion) {
      this.store.updateConversion(conversion.id, result);
    } else {
      this.store.addConversion(result);
    }
  }

  deleteConversion(row: ConversionRow, index: number): void {
    const conversion: Conversion = {
      id: row.id,
      fromMetricId: row.fromMetricId,
      toMetricId: row.toMetricId,
    };

    this.store.deleteConversion(row.id);
    this.toasts.show('Conversion deleted', {
      action: { label: 'Undo', run: () => this.store.restoreConversion(conversion, index) },
    });
  }

  onDrop(event: CdkDragDrop<unknown>): void {
    this.store.reorderConversions(event.previousIndex, event.currentIndex);
  }

  /** Width of the progress bar; capped so >100% conversions still fit. */
  barWidth(row: ConversionRow): number {
    return Math.min(row.percentage ?? 0, 100);
  }
}
