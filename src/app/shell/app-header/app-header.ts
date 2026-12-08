import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

import { PERIOD_OPTIONS } from '../../dashboard/period-options';
import { DashboardStore } from '../../dashboard/dashboard.store';
import {
  MetricEditor,
  type MetricEditorData,
} from '../../dashboard/metrics/metric-editor/metric-editor';
import type { MetricData } from '../../dashboard/dashboard.models';
import { Button } from '../../ui/button/button';
import { Dialog } from '../../ui/dialog/dialog';
import { Icon } from '../../ui/icon/icon';
import { Segmented } from '../../ui/segmented/segmented';
import { ThemeMenu } from '../theme-menu/theme-menu';

@Component({
  selector: 'app-header',
  imports: [RouterLink, Button, Icon, Segmented, ThemeMenu],
  templateUrl: './app-header.html',
  styleUrl: './app-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeader {
  readonly store = inject(DashboardStore);
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);

  readonly periodOptions = PERIOD_OPTIONS;

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly onSettings = computed(() => this.url().startsWith('/settings'));

  async addMetric(): Promise<void> {
    const ref = this.dialog.open<MetricEditor, MetricEditorData, MetricData>(MetricEditor, {
      data: { metric: null },
      width: 420,
    });
    const result = await ref.closed;

    if (result) {
      this.store.addMetric(result);
    }
  }
}
