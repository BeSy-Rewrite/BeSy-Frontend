import { Component, input, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { FormComponent } from '../../../../../../components/form-component/form-component.component';
import { ORDER_MAIN_OFFER_FORM_CONFIG } from '../../../../../../configs/order/order-main-offer.formconfig';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';

@Component({
  selector: 'app-order-main-offer',
  imports: [FormComponent],
  templateUrl: './order-main-offer.component.html',
  styleUrl: './order-main-offer.component.scss',
})
export class OrderMainOfferComponent implements OrderEditTabComponent {
  order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup<any>>();
  readonly isEditable = input.required<boolean>();

  protected readonly formConfig = signal(ORDER_MAIN_OFFER_FORM_CONFIG);
}
