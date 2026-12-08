import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  viewChild,
} from '@angular/core';
import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartDataset,
  type ChartOptions,
  type Plugin,
} from 'chart.js';

import {
  normalizeChartSeries,
  type ActivityChartData,
  type ChartGranularity,
  type ChartSeries,
} from '../../dashboard.aggregations';
import type { ChartMarker, ChartScale, MetricId } from '../../dashboard.models';
import { DashboardStore } from '../../dashboard.store';
import { parseLocalDate } from '../../date-utils';
import { PERIOD_OPTIONS } from '../../period-options';
import { Button } from '../../../ui/button/button';
import { Dialog } from '../../../ui/dialog/dialog';
import { Icon } from '../../../ui/icon/icon';
import { Segmented, type SegmentedOption } from '../../../ui/segmented/segmented';
import { Theme } from '../../../ui/theme/theme';
import { Toasts } from '../../../ui/toast/toast';
import {
  ChartMarkerEditor,
  type ChartMarkerEditorData,
  type ChartMarkerEditorResult,
} from '../chart-marker-editor/chart-marker-editor';

// Register only what the line chart uses (keeps the bundle small).
Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip);

const MARKER_AXIS = 'yMarkers';

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const weekDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** Fits "100%" and four-digit counts at 11px. */
const Y_AXIS_WIDTH = 40;

export const SCALE_OPTIONS: SegmentedOption<ChartScale>[] = [
  { value: 'count', label: '#', title: 'Count: real numbers', ariaLabel: 'Count' },
  {
    value: 'relative',
    label: '%',
    title: 'Relative: each line as % of its own peak',
    ariaLabel: 'Relative to peak',
  },
];

function formatDate(value: string, format: Intl.DateTimeFormat): string {
  const date = parseLocalDate(value);
  return date ? format.format(date) : value;
}

/** Draws a dashed vertical line through every chart note. */
const markerLines: Plugin<'line'> = {
  id: 'markerLines',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea } = chart;
    const xScale = chart.scales['x'];

    ctx.save();
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);

    for (const dataset of chart.data.datasets) {
      if (dataset.yAxisID !== MARKER_AXIS) {
        continue;
      }

      dataset.data.forEach((value, index) => {
        if (value !== null) {
          const x = xScale.getPixelForValue(index);
          ctx.strokeStyle = String(dataset.borderColor);
          ctx.beginPath();
          ctx.moveTo(x, chartArea.top);
          ctx.lineTo(x, chartArea.bottom);
          ctx.stroke();
        }
      });
    }

    ctx.restore();
  },
};

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

@Component({
  selector: 'app-activity-chart',
  imports: [Button, Icon, Segmented],
  templateUrl: './activity-chart.html',
  styleUrl: './activity-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityChart implements OnDestroy {
  readonly store = inject(DashboardStore);
  private readonly dialog = inject(Dialog);
  private readonly toasts = inject(Toasts);
  private readonly theme = inject(Theme);

  readonly periodOptions = PERIOD_OPTIONS;
  readonly scaleOptions = SCALE_OPTIONS;
  readonly formatShort = (value: string) => formatDate(value, shortDate);

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart<'line', (number | null)[], string>;

  /** Data of the latest render, read by tooltip and tick callbacks. */
  private view: {
    labels: string[];
    series: ChartSeries[];
    granularity: ChartGranularity;
    scale: ChartScale;
    lastBucketPartial: boolean;
  } = { labels: [], series: [], granularity: 'day', scale: 'count', lastBucketPartial: false };

  readonly selectedIds = computed(() => new Set(this.store.chartMetricIds()));

  readonly isEmpty = computed(() =>
    this.store.chartData().series.every((series) => series.values.every((value) => !value)),
  );

  readonly subtitle = computed(() => {
    const weekly = this.store.chartData().granularity === 'week';

    if (this.store.chartScale() === 'relative') {
      return `${weekly ? 'Weekly' : 'Daily'} · % of peak`;
    }
    return weekly ? 'Per week' : 'Per day';
  });

  constructor() {
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      const data = this.store.chartData();
      const scale = this.store.chartScale();
      const markers = this.store.chartMarkers();

      this.theme.scheme(); // re-read colours when the theme changes

      if (canvas) {
        this.view = {
          labels: data.labels,
          series: data.series,
          granularity: data.granularity,
          scale,
          lastBucketPartial: data.lastBucketPartial,
        };
        this.render(canvas, data, markers);
      }
    });
  }

  private render(canvas: HTMLCanvasElement, data: ActivityChartData, markers: ChartMarker[]): void {
    const { labels, series, indexByDate } = data;
    const relative = this.view.scale === 'relative';

    const lines: ChartDataset<'line', (number | null)[]>[] = series.map((metric) => ({
      label: metric.name,
      data: relative ? normalizeChartSeries(metric.values) : metric.values,
      borderColor: metric.color,
      backgroundColor: metric.color,
      borderWidth: 2,
      tension: 0.3,
      cubicInterpolationMode: 'monotone',
      pointRadius: labels.length > 45 ? 0 : 2,
      pointHoverRadius: 4,
      pointBorderWidth: 0,
      // The current week is not over yet: draw its segment dashed.
      segment: {
        borderDash: (context) =>
          data.lastBucketPartial && context.p1DataIndex === labels.length - 1 ? [4, 4] : undefined,
      },
    }));

    // Notes sit near the top; several in the same bucket are stacked.
    const stacked = new Map<number, number>();
    const notes: ChartDataset<'line', (number | null)[]>[] = markers.map((marker) => {
      const index = indexByDate.get(marker.date);
      const stack = index === undefined ? 0 : (stacked.get(index) ?? 0);

      if (index !== undefined) {
        stacked.set(index, stack + 1);
      }

      return {
        label: marker.description,
        data: labels.map((_, i) => (i === index ? Math.max(0.1, 0.94 - stack * 0.09) : null)),
        yAxisID: MARKER_AXIS,
        borderColor: marker.color,
        backgroundColor: marker.color,
        showLine: false,
        pointStyle: 'rectRot',
        pointRadius: 5,
        pointHoverRadius: 7,
      };
    });

    const datasets = [...lines, ...notes];

    if (this.chart) {
      this.chart.data.labels = labels;
      this.chart.data.datasets = datasets;
      this.chart.options = this.options();
      this.chart.update('none');
    } else {
      this.chart = new Chart<'line', (number | null)[], string>(canvas, {
        type: 'line',
        data: { labels, datasets },
        options: this.options(),
        plugins: [markerLines],
      });
    }
  }

  private options(): ChartOptions<'line'> {
    const grid = cssVar('--chart-grid');
    const muted = cssVar('--text-3');
    const relative = this.view.scale === 'relative';

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 4 } },
      plugins: {
        tooltip: {
          ...this.tooltipColors(),
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
          boxPadding: 4,
          usePointStyle: true,
          titleFont: { weight: 'bold', size: 12 },
          bodyFont: { size: 12 },
          callbacks: {
            title: (items) => (items[0] ? this.formatBucket(String(items[0].label), longDate) : ''),
            label: (context) => {
              if (context.dataset.yAxisID === MARKER_AXIS) {
                return ` ${context.dataset.label ?? ''}`;
              }

              const raw = this.view.series[context.datasetIndex]?.values[context.dataIndex] ?? 0;
              const value = ` ${context.dataset.label}: ${raw}`;

              return relative ? `${value} (${context.formattedValue}% of peak)` : value;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: muted,
            font: { size: 11 },
            autoSkip: true,
            maxTicksLimit: 7,
            maxRotation: 0,
            callback: (_, index) => formatDate(this.view.labels[index] ?? '', shortDate),
          },
        },
        y: {
          // Fixed width so the plot does not shift between "8" and "100%".
          afterFit: (scale) => {
            scale.width = Y_AXIS_WIDTH;
          },
          beginAtZero: true,
          suggestedMax: relative ? 100 : 4,
          border: { display: false },
          grid: { color: grid },
          ticks: {
            color: muted,
            font: { size: 11 },
            maxTicksLimit: 5,
            precision: 0,
            callback: (value) => (relative ? `${value}%` : `${value}`),
          },
        },
        [MARKER_AXIS]: { type: 'linear', display: false, min: 0, max: 1 },
      },
    };
  }

  /** "Mon, Nov 3, 2026" for days, "Week of Nov 3, 2026" for weeks. */
  private formatBucket(label: string, format: Intl.DateTimeFormat): string {
    const date = formatDate(label, this.view.granularity === 'week' ? weekDate : format);
    if (this.view.granularity !== 'week') {
      return date;
    }

    const isLast = label === this.view.labels.at(-1);
    return `Week of ${date}${isLast && this.view.lastBucketPartial ? ' (so far)' : ''}`;
  }

  private tooltipColors() {
    return {
      backgroundColor: cssVar('--surface'),
      borderColor: cssVar('--border-strong'),
      titleColor: cssVar('--text'),
      bodyColor: cssVar('--text-2'),
    };
  }

  toggleMetric(metricId: MetricId): void {
    const selected = new Set(this.selectedIds());

    if (selected.has(metricId)) {
      selected.delete(metricId);
    } else {
      selected.add(metricId);
    }

    // Keep the dashboard order so colours/legend stay stable.
    this.store.setChartMetrics(
      this.store
        .metrics()
        .map((metric) => metric.id)
        .filter((id) => selected.has(id)),
    );
  }

  async openMarkerEditor(marker: ChartMarker | null = null): Promise<void> {
    const result = await this.dialog.open<
      ChartMarkerEditor,
      ChartMarkerEditorData,
      ChartMarkerEditorResult
    >(ChartMarkerEditor, {
      data: { marker },
    }).closed;

    if (!result) {
      return;
    }

    if (result.action === 'delete' && marker) {
      this.store.deleteChartMarker(marker.id);
      this.toasts.show('Note deleted', {
        action: { label: 'Undo', run: () => this.store.restoreChartMarker(marker) },
      });
    } else if (result.action === 'save') {
      if (marker) {
        this.store.updateChartMarker(marker.id, result.marker);
      } else {
        this.store.addChartMarker(result.marker);
      }
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }
}
