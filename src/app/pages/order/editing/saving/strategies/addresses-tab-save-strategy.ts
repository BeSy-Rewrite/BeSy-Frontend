import { Injectable, inject } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Observable, from, map, of, switchMap, tap, throwError } from 'rxjs';
import { AddressRequestDTO } from '../../../../../api-services-v2';
import { OrdersWrapperService } from '../../../../../services/wrapper-services/orders/orders-wrapper.service';
import { PersonsWrapperService } from '../../../../../services/wrapper-services/persons-wrapper.service';
import { EditingFormattedOrder } from '../../editing-formatted-order';
import { EditOrderFormattingService } from '../../formatting/edit-order-formatting.service';
import {
  AddressSelection,
  OrderAddressesStateService,
  addressIdOf,
} from '../../tabs/order-edit-addresses/order-addresses-state.service';
import { OrderEditTabIdentifier } from '../../tabs/order-edit-tab.config';
import { TabSaveStrategy } from '../tab-save-strategy';

@Injectable()
export class AddressesTabSaveStrategy implements TabSaveStrategy {
  readonly tabIdentifier = OrderEditTabIdentifier.ADDRESSES;

  private readonly state = inject(OrderAddressesStateService);
  private readonly personsService = inject(PersonsWrapperService);
  private readonly ordersService = inject(OrdersWrapperService);
  private readonly formatting = inject(EditOrderFormattingService);

  save(
    formGroup: FormGroup,
    order: EditingFormattedOrder
  ): Observable<Partial<EditingFormattedOrder>> {
    if (!this.state.isDirty()) return of({});

    const same = this.state.sameAsRecipient();
    const delivery = this.state.delivery();
    const invoice = same ? delivery : this.state.invoice();
    const deliveryForm = formGroup.get('delivery.address');
    const invoiceForm = formGroup.get('invoice.address');

    // Only forms of the 'new' mode have to be valid.
    const newForms = [
      delivery.mode === 'new' ? deliveryForm : null,
      !same && invoice.mode === 'new' ? invoiceForm : null,
    ].filter((form): form is AbstractControl => !!form);

    if (newForms.some(form => form.invalid)) {
      newForms.forEach(form => form.markAllAsTouched());
      return throwError(() => new Error('Bitte überprüfen Sie die Eingaben im Adressformular.'));
    }

    return this.resolveAddressId(delivery, deliveryForm).pipe(
      switchMap(deliveryAddressId =>
        (same ? of(deliveryAddressId) : this.resolveAddressId(invoice, invoiceForm)).pipe(
          map(invoiceAddressId => ({ deliveryAddressId, invoiceAddressId }))
        )
      ),
      switchMap(({ deliveryAddressId, invoiceAddressId }) =>
        // Deliberately not `mapFormattedOrderToRequest`: it would send `quote_date: ''` etc.
        this.ordersService.patchOrderById(order.id, {
          delivery_person_id: delivery.person?.id,
          invoice_person_id: invoice.person?.id,
          delivery_address_id: deliveryAddressId,
          invoice_address_id: invoiceAddressId,
        })
      ),
      switchMap(updated => this.formatting.formatOrderData(updated)),
      // reload the addresses (a new one may exist now) and re-init: 'new' becomes 'existing'
      switchMap(formatted =>
        this.personsService.getAllPersonsAddresses().pipe(
          tap(addresses => this.state.init(formatted, addresses)),
          map(() => formatted)
        )
      )
    );
  }

  revert(_formGroup: FormGroup): void {
    this.state.reset();
  }

  private resolveAddressId(
    selection: AddressSelection,
    form: AbstractControl | null
  ): Observable<number | undefined> {
    if (selection.mode !== 'new') return of(addressIdOf(selection));
    return from(
      this.personsService.createPersonAddress(form!.getRawValue() as AddressRequestDTO)
    ).pipe(map(created => created.id));
  }
}
