import { InputSignal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { EditingFormattedOrder } from '../editing-formatted-order';

export interface OrderEditTabComponent {
  order: InputSignal<EditingFormattedOrder>;
  readonly formGroup: InputSignal<FormGroup<any>>;

  readonly isEditable: InputSignal<boolean>;
}
