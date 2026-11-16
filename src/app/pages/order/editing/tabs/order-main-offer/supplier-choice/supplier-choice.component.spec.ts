import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SupplierChoiceComponent } from './supplier-choice.component';

describe('SupplierChoiceComponent', () => {
  let component: SupplierChoiceComponent;
  let fixture: ComponentFixture<SupplierChoiceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierChoiceComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SupplierChoiceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
