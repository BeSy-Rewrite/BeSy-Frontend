import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  output,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatTableDataSource } from '@angular/material/table';
import { AddressResponseDTO, PersonResponseDTO } from '../../../../../../api-services-v2';
import {
  FormComponent,
  FormConfig,
} from '../../../../../../components/form-component/form-component.component';
import { GenericTableComponent } from '../../../../../../components/generic-table/generic-table.component';
import { ORDER_ADDRESS_FORM_CONFIG } from '../../../../../../configs/order/order-config';
import {
  AutocompleteOption,
  createAutocompleteOption,
} from '../../../../../../form-config-patching/autocomplete-option';
import { TableColumn } from '../../../../../../models/generic-table';
import { formatPerson } from '../../../../../../utils/formatting';
import {
  addressIdOf,
  AddressMode,
  AddressRole,
  AddressSelection,
} from '../order-addresses-state.service';

const MODE_LABELS: Record<AddressMode, string> = {
  existing: 'Gespeicherte Adresse',
  preferred: 'Bevorzugte Adresse',
  selected: 'Bestehende Adresse auswählen',
  new: 'Neue Adresse erstellen',
};

const MODE_INFO: Record<AddressMode, string> = {
  existing: 'Dies ist die aktuell gespeicherte Adresse. Sie können die Daten unterhalb überprüfen.',
  preferred:
    'Hinterlegte bevorzugte Adresse der Person. Sie können die Daten unterhalb überprüfen.',
  selected: 'Wählen Sie eine Adresse aus der Tabelle aus und überprüfen Sie die Daten unterhalb.',
  new: 'Neue Adresse erstellen: bitte Formular ausfüllen.',
};

@Component({
  selector: 'app-address-selector',
  imports: [FormComponent, GenericTableComponent, MatButtonToggleModule],
  templateUrl: './address-selector.component.html',
  styleUrl: './address-selector.component.scss',
})
export class AddressSelectorComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly role = input.required<AddressRole>();
  readonly title = input.required<string>();
  /** Name of the person autocomplete field, e.g. `delivery_person_id`. */
  readonly personField = input.required<string>();
  readonly personConfig = input.required<FormConfig>();
  readonly selection = input.required<AddressSelection>();
  readonly addresses = input.required<AddressResponseDTO[]>();
  readonly isEditable = input.required<boolean>();
  /** Tab-level group. This component registers its sub-groups under `role()`. */
  readonly formGroup = input.required<FormGroup>();

  readonly personChange = output<PersonResponseDTO | undefined>();
  readonly modeChange = output<AddressMode>();
  readonly addressPick = output<number>();

  protected readonly personGroup = new FormGroup({});
  protected readonly addressGroup = new FormGroup({});
  // own copy without the hard-coded subtitle -> the shared constant is never mutated
  protected readonly addressConfig: FormConfig = {
    ...ORDER_ADDRESS_FORM_CONFIG,
    subtitle: undefined,
  };

  protected readonly columns: TableColumn<AddressResponseDTO>[] = [
    { id: 'id', label: 'ID' },
    { id: 'street', label: 'Straße' },
    { id: 'town', label: 'Stadt' },
    { id: 'postal_code', label: 'Postleitzahl' },
    { id: 'country', label: 'Land' },
  ];
  protected readonly tableDataSource = computed(() => new MatTableDataSource(this.addresses()));

  protected readonly modes = computed(() => {
    const { savedAddressId, person } = this.selection();
    return (Object.keys(MODE_LABELS) as AddressMode[])
      .filter(mode => mode !== 'existing' || savedAddressId !== undefined)
      .map(mode => ({
        mode,
        label: MODE_LABELS[mode],
        disabled: mode === 'preferred' && !person?.address_id,
      }));
  });
  protected readonly infoText = computed(() => MODE_INFO[this.selection().mode]);

  private readonly shownAddress = computed(() =>
    this.addresses().find(a => a.id === addressIdOf(this.selection()))
  );
  private previousMode?: AddressMode;

  protected readonly isPersonSelected = computed(() => !!this.selection().person);

  constructor() {
    // Address form: editable only for 'new', otherwise it mirrors the resolved address.
    effect(() => {
      const { mode } = this.selection();
      const address = this.shownAddress();

      if (mode === 'new') {
        if (this.previousMode !== 'new') this.addressGroup.reset();
        this.addressGroup.enable();
      } else {
        this.addressGroup.disable();
        if (address) this.addressGroup.patchValue(address);
        else this.addressGroup.reset();
      }
      this.previousMode = mode;
    });

    // Keep the person control in sync with the state (revert, re-init after save).
    effect(() => {
      const person = this.selection().person;
      const control = this.personGroup.get(this.personField());
      if (control && control.value?.value?.id !== person?.id) {
        control.setValue(person ? createAutocompleteOption(person, formatPerson) : null);
      }
    });
  }

  ngOnInit(): void {
    const key = this.role();
    this.formGroup().setControl(
      key,
      new FormGroup({ person: this.personGroup, address: this.addressGroup })
    );
    // a destroyed selector (invoice hidden) must not block the tab's validity
    this.destroyRef.onDestroy(() => this.formGroup().removeControl(key));
  }

  protected onPersonChanged({ field, value }: { field: string; value: unknown }): void {
    if (field !== this.personField()) return;
    const option = value as AutocompleteOption<PersonResponseDTO> | null | undefined;
    this.personChange.emit(option?.value);
  }
}
