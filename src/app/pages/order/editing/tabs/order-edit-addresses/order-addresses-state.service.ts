import { computed, Injectable, signal } from '@angular/core';
import { AddressResponseDTO, PersonResponseDTO } from '../../../../../api-services-v2';
import { EditingFormattedOrder } from '../../editing-formatted-order';

export type AddressMode = 'existing' | 'preferred' | 'selected' | 'new';
export type AddressRole = 'delivery' | 'invoice';

export interface AddressSelection {
  person?: PersonResponseDTO;
  mode: AddressMode;
  /** Address currently stored on the order (mode 'existing'). */
  savedAddressId?: number;
  /** Row picked in the table (mode 'selected'). */
  selectedAddressId?: number;
}

interface Snapshot {
  delivery: AddressSelection;
  invoice: AddressSelection;
  sameAsRecipient: boolean;
}

/** The address id a selection points to. `undefined` for 'new' (not created yet) or no pick. */
export function addressIdOf(selection: AddressSelection): number | undefined {
  switch (selection.mode) {
    case 'existing':
      return selection.savedAddressId;
    case 'preferred':
      return selection.person?.address_id;
    case 'selected':
      return selection.selectedAddressId;
    case 'new':
      return undefined;
  }
}

const signature = (s: Snapshot) =>
  JSON.stringify([
    s.sameAsRecipient,
    ...[s.delivery, s.invoice].map(x => [x.person?.id, x.mode, x.selectedAddressId]),
  ]);

/** Provided in `OrderEditComponent`, shared by the tab and `AddressesTabSaveStrategy`. */
@Injectable()
export class OrderAddressesStateService {
  readonly addresses = signal<AddressResponseDTO[]>([]);
  readonly delivery = signal<AddressSelection>({ mode: 'selected' });
  readonly invoice = signal<AddressSelection>({ mode: 'selected' });
  readonly sameAsRecipient = signal(true);

  private readonly initial = signal<Snapshot>(this.snapshot());

  readonly isDirty = computed(
    () =>
      signature({
        delivery: this.delivery(),
        invoice: this.invoice(),
        sameAsRecipient: this.sameAsRecipient(),
      }) !== signature(this.initial())
  );

  /** Derives the state from the persisted order (on load and after saving). */
  init(order: EditingFormattedOrder, addresses: AddressResponseDTO[]): void {
    const fromOrder = (person?: PersonResponseDTO, savedId?: number): AddressSelection => {
      const known = savedId !== undefined && addresses.some(a => a.id === savedId);
      return {
        person,
        mode: known ? 'existing' : 'selected',
        savedAddressId: known ? savedId : undefined,
      };
    };

    const deliveryPerson = order.delivery_person_id?.value;
    const invoicePerson = order.invoice_person_id?.value;

    const differs =
      (invoicePerson && deliveryPerson && invoicePerson.id !== deliveryPerson.id) ||
      (order.invoice_address_id && order.invoice_address_id !== order.delivery_address_id);

    this.addresses.set(addresses);
    this.delivery.set(fromOrder(deliveryPerson, order.delivery_address_id));
    this.invoice.set(fromOrder(invoicePerson, order.invoice_address_id));
    this.sameAsRecipient.set(!differs);
    this.initial.set(this.snapshot());
  }

  reset(): void {
    const { delivery, invoice, sameAsRecipient } = this.initial();
    this.delivery.set(delivery);
    this.invoice.set(invoice);
    this.sameAsRecipient.set(sameAsRecipient);
  }

  setPerson(role: AddressRole, person: PersonResponseDTO | undefined): void {
    this.update(role, current => {
      if (current.person?.id === person?.id) return current; // idempotent (see "Things to verify")
      const next = { ...current, person };
      if (current.mode === 'existing' || current.mode === 'new') return next; // don't override
      return { ...next, mode: person?.address_id ? 'preferred' : 'selected' };
    });
  }

  setMode(role: AddressRole, mode: AddressMode): void {
    this.update(role, current => ({
      ...current,
      mode,
      selectedAddressId: mode === 'selected' ? current.selectedAddressId : undefined,
    }));
  }

  pickAddress(role: AddressRole, addressId: number): void {
    this.update(role, current => ({ ...current, selectedAddressId: addressId }));
  }

  private update(role: AddressRole, fn: (s: AddressSelection) => AddressSelection): void {
    (role === 'delivery' ? this.delivery : this.invoice).update(fn);
  }

  private snapshot(): Snapshot {
    return {
      delivery: this.delivery(),
      invoice: this.invoice(),
      sameAsRecipient: this.sameAsRecipient(),
    };
  }
}
