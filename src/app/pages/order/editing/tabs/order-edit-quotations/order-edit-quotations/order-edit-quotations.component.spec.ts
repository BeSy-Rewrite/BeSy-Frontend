import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderEditQuotationsComponent } from './order-edit-quotations.component';

describe('OrderEditQuotationsComponent', () => {
  let component: OrderEditQuotationsComponent;
  let fixture: ComponentFixture<OrderEditQuotationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderEditQuotationsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderEditQuotationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
