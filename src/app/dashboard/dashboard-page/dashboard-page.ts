import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ActivityChart } from '../activity/activity-chart/activity-chart';
import { ConversionPanel } from '../conversions/conversion-panel/conversion-panel';
import { DashboardStore } from '../dashboard.store';
import { MetricGrid } from '../metrics/metric-grid/metric-grid';
import { Icon } from '../../ui/icon/icon';

@Component({
  selector: 'app-dashboard-page',
  imports: [MetricGrid, ActivityChart, ConversionPanel, Icon],
  template: `
    @if (store.isLoading()) {
      <div class="skeleton" aria-busy="true" aria-label="Loading dashboard">
        <div class="skeleton__cards">
          @for (_ of [1, 2, 3, 4]; track $index) {
            <div class="skeleton__block"></div>
          }
        </div>
        <div class="skeleton__panels">
          <div class="skeleton__block"></div>
          <div class="skeleton__block"></div>
        </div>
      </div>
    } @else if (store.loadError()) {
      <p class="alert alert--danger" role="alert">
        <app-icon name="alert" [size]="16" />
        ApplyMeter could not load your data. Reopen the extension to try again.
      </p>
    } @else {
      @if (store.saveError()) {
        <p class="alert alert--danger" role="alert">
          <app-icon name="alert" [size]="16" />
          The last change could not be saved.
        </p>
      }

      <app-metric-grid />

      <div class="panels">
        <app-activity-chart />
        <app-conversion-panel />
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 100%;
      padding: 12px 16px;
    }

    .panels {
      display: grid;
      flex: 1 0 340px;
      grid-template-columns: minmax(0, 1fr) 280px;
      grid-template-rows: minmax(0, 1fr);
      gap: 12px;
      /* Fills the rest of the popup; Chart.js sizes the canvas from it. */
      min-height: 340px;
    }

    .skeleton,
    .skeleton__panels {
      display: grid;
      gap: 12px;
    }

    .skeleton__cards {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      height: 152px;
    }

    .skeleton__panels {
      grid-template-columns: 1fr 280px;
      height: 340px;
    }

    .skeleton__block {
      border-radius: var(--radius-lg);
      background: linear-gradient(90deg, var(--surface-3), var(--surface-2), var(--surface-3));
      background-size: 200% 100%;
      animation: shimmer 1.2s linear infinite;
    }

    @keyframes shimmer {
      to {
        background-position: -200% 0;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  readonly store = inject(DashboardStore);
}
