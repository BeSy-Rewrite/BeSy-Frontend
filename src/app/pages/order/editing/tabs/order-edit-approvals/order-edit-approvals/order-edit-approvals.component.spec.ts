import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderEditApprovalsComponent } from './order-edit-approvals.component';

describe('OrderEditApprovalsComponent', () => {
  let component: OrderEditApprovalsComponent;
  let fixture: ComponentFixture<OrderEditApprovalsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderEditApprovalsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderEditApprovalsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
