import { TestBed } from '@angular/core/testing';

import { DashboardStore } from '../../dashboard.store';
import { MetricGrid } from './metric-grid';

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve));
};

describe('MetricGrid', () => {
  it('increments a metric with its digit key', async () => {
    const fixture = TestBed.createComponent(MetricGrid);
    const store = TestBed.inject(DashboardStore);
    await settle();
    await fixture.whenStable();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));

    expect(store.allTimeMetricTotals().get('interviews')).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('app-metric-card').length).toBe(4);
  });
});
