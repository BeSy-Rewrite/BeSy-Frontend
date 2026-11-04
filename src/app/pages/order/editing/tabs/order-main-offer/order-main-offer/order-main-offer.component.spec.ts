import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderMainOfferComponent } from './order-main-offer.component';

describe('OrderMainOfferComponent', () => {
  let component: OrderMainOfferComponent;
  let fixture: ComponentFixture<OrderMainOfferComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderMainOfferComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderMainOfferComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
