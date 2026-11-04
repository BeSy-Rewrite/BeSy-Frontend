import { Component, input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';

@Component({
  selector: 'app-order-main-offer',
  imports: [],
  templateUrl: './order-main-offer.component.html',
  styleUrl: './order-main-offer.component.scss',
})
export class OrderMainOfferComponent implements OrderEditTabComponent {
  order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup<any>>();
}
