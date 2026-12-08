import { TestBed } from '@angular/core/testing';

import { ActivityChart } from './activity-chart';

describe('ActivityChart', () => {
  it('should create', async () => {
    const fixture = TestBed.createComponent(ActivityChart);
    await fixture.whenStable();

    expect(fixture.componentInstance).toBeTruthy();
  });
});
