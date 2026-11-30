import { Component, DestroyRef, OnInit, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { MatRadioModule } from '@angular/material/radio';
import { shareReplay } from 'rxjs';
import {
  ORDER_DELIVERY_PERSON_FORM_CONFIG,
  ORDER_INVOICE_PERSON_FORM_CONFIG,
} from '../../../../../../configs/order/order-config';
import {
  patchAutocompleteOptions,
  patchFormDefaultValues,
} from '../../../../../../form-config-patching/form-config-patching.util';
import { PersonsWrapperService } from '../../../../../../services/wrapper-services/persons-wrapper.service';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';
import { AddressSelectorComponent } from '../address-selector/address-selector.component';
import { OrderAddressesStateService } from '../order-addresses-state.service';

@Component({
  selector: 'app-order-edit-addresses',
  imports: [AddressSelectorComponent, MatRadioModule],
  templateUrl: './order-edit-addresses.component.html',
  styleUrl: './order-edit-addresses.component.scss',
})
export class OrderEditAddressesComponent implements OrderEditTabComponent, OnInit {
  protected readonly state = inject(OrderAddressesStateService);
  private readonly personsService = inject(PersonsWrapperService);
  private readonly destroyRef = inject(DestroyRef);

  readonly order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup>();
  readonly isEditable = input.required<boolean>();

  protected readonly deliveryPersonConfig = signal(ORDER_DELIVERY_PERSON_FORM_CONFIG);
  protected readonly invoicePersonConfig = signal(ORDER_INVOICE_PERSON_FORM_CONFIG);

  constructor() {
    effect(() => {
      if (this.state.isDirty()) this.formGroup().markAllAsDirty();
    });
  }

  ngOnInit(): void {
    const persons$ = this.personsService
      .getAllPersonsFormattedForAutocomplete()
      .pipe(shareReplay(1));
    patchAutocompleteOptions(
      this.deliveryPersonConfig,
      { delivery_person_id: persons$ },
      this.destroyRef
    );
    patchAutocompleteOptions(
      this.invoicePersonConfig,
      { invoice_person_id: persons$ },
      this.destroyRef
    );
    patchFormDefaultValues(this.deliveryPersonConfig, this.order());
    patchFormDefaultValues(this.invoicePersonConfig, this.order());

    this.personsService
      .getAllPersonsAddresses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(addresses => this.state.init(this.order(), addresses));
  }
}
