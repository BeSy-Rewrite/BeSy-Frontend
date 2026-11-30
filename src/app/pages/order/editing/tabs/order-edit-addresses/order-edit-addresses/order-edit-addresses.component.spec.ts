import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderEditAddressesComponent } from './order-edit-addresses.component';

describe('OrderEditAddressesComponent', () => {
  let component: OrderEditAddressesComponent;
  let fixture: ComponentFixture<OrderEditAddressesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderEditAddressesComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderEditAddressesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
