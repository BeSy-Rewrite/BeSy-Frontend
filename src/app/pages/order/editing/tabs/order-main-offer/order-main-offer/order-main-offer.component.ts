import { Component, DestroyRef, inject, input, OnChanges, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { FormComponent } from '../../../../../../components/form-component/form-component.component';
import { ORDER_MAIN_OFFER_FORM_CONFIG } from '../../../../../../configs/order/order-main-offer.formconfig';
import {
  patchAutocompleteOptions,
  patchFormDefaultValues,
} from '../../../../../../form-config-patching/form-config-patching.util';
import { CurrenciesWrapperService } from '../../../../../../services/wrapper-services/currencies-wrapper.service';
import { SuppliersWrapperService } from '../../../../../../services/wrapper-services/suppliers-wrapper.service';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';

@Component({
  selector: 'app-order-main-offer',
  imports: [FormComponent],
  templateUrl: './order-main-offer.component.html',
  styleUrl: './order-main-offer.component.scss',
})
export class OrderMainOfferComponent implements OrderEditTabComponent, OnChanges {
  order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup<any>>();
  readonly isEditable = input.required<boolean>();

  protected readonly formConfig = signal(ORDER_MAIN_OFFER_FORM_CONFIG);

  private readonly destroyRef = inject(DestroyRef);
  private readonly currencyService = inject(CurrenciesWrapperService);
  private readonly supplierService = inject(SuppliersWrapperService);

  ngOnChanges() {
    patchAutocompleteOptions(
      this.formConfig,
      {
        currency: this.currencyService.getAllCurrenciesForAutocomplete(),
        supplier_id: this.supplierService.getAllSuppliersFormattedForAutocomplete(),
      },
      this.destroyRef
    );

    patchFormDefaultValues(this.formConfig, this.order());
  }

  handleSupplierChange(event: { field: string; value: any }) {
    if (event.field !== 'supplier_id') {
      return;
    }
    console.log('Supplier changed to:', event.value);
    const customerIdControl = this.formGroup().get('customer_id');

    if (event.value === null || event.value === undefined) {
      this.formGroup().patchValue({ customer_id: null });
      this.formConfig.update(config => ({
        ...config,
        fields: config.fields.map(field =>
          field.name === 'customer_id' ? { ...field, options: [], editable: false } : field
        ),
      }));

      customerIdControl?.disable();
      return;
    }

    this.formConfig.update(config => ({
      ...config,
      fields: config.fields.map(field =>
        field.name === 'customer_id' ? { ...field, editable: true } : field
      ),
    }));
    customerIdControl?.enable();
    console.log('Fetching customer IDs for supplier ID:', event.value);
  }
}
