import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { Metric, MetricId } from '../../dashboard.models';
import { Button } from '../../../ui/button/button';
import { Icon } from '../../../ui/icon/icon';
import { MENU } from '../../../ui/menu/menu';

const SPARK_WIDTH = 76;
const SPARK_HEIGHT = 30;

@Component({
  selector: 'app-metric-card',
  imports: [Button, Icon, ...MENU],
  templateUrl: './metric-card.html',
  styleUrl: './metric-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricCard {
  readonly metric = input.required<Metric>();
  /** Total for the selected period. */
  readonly value = input.required<number>();
  readonly periodLabel = input('');
  readonly canDecrement = input(true);
  /** Daily values for the sparkline, oldest first. */
  readonly trend = input<number[]>([]);
  /** Keyboard key that increments this metric, if any. */
  readonly shortcut = input<string | null>(null);

  readonly increment = output<MetricId>();
  readonly decrement = output<MetricId>();
  readonly edit = output<Metric>();
  readonly makeQuick = output<Metric>();
  readonly clearQuick = output<Metric>();
  readonly quickHint = input('');
  /** Used by the toolbar click and the keyboard shortcut. */
  readonly isQuick = input(false);
  readonly remove = output<Metric>();

  protected readonly sparkWidth = SPARK_WIDTH;
  protected readonly sparkHeight = SPARK_HEIGHT;

  protected readonly spark = computed(() => {
    const values = this.trend();

    if (values.length < 2) {
      return null;
    }

    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const step = SPARK_WIDTH / (values.length - 1);
    const y = (value: number) =>
      (SPARK_HEIGHT - 2 - ((value - min) / (max - min)) * (SPARK_HEIGHT - 4)).toFixed(1);
    const line = values
      .map((value, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${y(value)}`)
      .join('');

    return {
      line,
      area: `${line}L${SPARK_WIDTH} ${SPARK_HEIGHT}L0 ${SPARK_HEIGHT}Z`,
      total: values.reduce((sum, value) => sum + value, 0),
    };
  });
}
