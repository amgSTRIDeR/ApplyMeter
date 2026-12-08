import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_METRICS } from '../../dashboard.defaults';
import { MetricCard } from './metric-card';

describe('MetricCard', () => {
  let component: MetricCard;
  let fixture: ComponentFixture<MetricCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MetricCard],
    }).compileComponents();

    fixture = TestBed.createComponent(MetricCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('metric', DEFAULT_METRICS[0]);
    fixture.componentRef.setInput('value', 3);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
