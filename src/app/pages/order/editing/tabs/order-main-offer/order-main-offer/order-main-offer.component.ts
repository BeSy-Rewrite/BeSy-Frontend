import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  OnChanges,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { catchError, EMPTY, Subject, switchMap, tap } from 'rxjs';
import { SupplierResponseDTO } from '../../../../../../api-services-v2';
import {
  FieldOption,
  FormComponent,
} from '../../../../../../components/form-component/form-component.component';
import { ORDER_MAIN_OFFER_FORM_CONFIG } from '../../../../../../configs/order/order-main-offer.formconfig';
import { AutocompleteOption } from '../../../../../../form-config-patching/autocomplete-option';
import {
  patchAutocompleteOptions,
  patchFormDefaultValues,
} from '../../../../../../form-config-patching/form-config-patching.util';
import { CurrenciesWrapperService } from '../../../../../../services/wrapper-services/currencies-wrapper.service';
import { SuppliersWrapperService } from '../../../../../../services/wrapper-services/suppliers-wrapper.service';
import { formatPriceToGerman } from '../../../../../../utils/formatting';
import { calculateTotalNetPrice } from '../../../../../../utils/price-conversion.utils';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { ItemTablemodelMapperService } from '../../order-edit-items/item-tablemodel-mapper.service';
import { OrderItemsStateService } from '../../order-edit-items/order-items-state.service';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';

type SupplierOption = AutocompleteOption<SupplierResponseDTO> | null | undefined;
type CustomerFieldPatch = { options?: FieldOption[]; editable?: boolean };

const CUSTOMER_FIELD = 'customer_id';
const NO_SUPPLIER_OPTION = { label: 'Bitte wählen Sie zuerst einen Lieferanten aus.', value: null };
const NO_CUSTOMER_OPTION = { label: 'Keine Kundennummer vorhanden', value: null };

@Component({
  selector: 'app-order-main-offer',
  imports: [FormComponent],
  templateUrl: './order-main-offer.component.html',
  styleUrl: './order-main-offer.component.scss',
})
export class OrderMainOfferComponent implements OrderEditTabComponent, OnInit, OnChanges {
  order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup<any>>();
  readonly isEditable = input.required<boolean>();

  protected readonly formConfig = signal(ORDER_MAIN_OFFER_FORM_CONFIG);

  private readonly destroyRef = inject(DestroyRef);
  private readonly itemsStateService = inject(OrderItemsStateService);
  private readonly itemTableModelMapper = inject(ItemTablemodelMapperService);
  private readonly currencyService = inject(CurrenciesWrapperService);
  private readonly supplierService = inject(SuppliersWrapperService);
  private readonly supplierChange$ = new Subject<SupplierOption>();

  protected readonly quotePrice = computed(() =>
    formatPriceToGerman(
      calculateTotalNetPrice(
        this.itemsStateService
          .items()
          .map(item => this.itemTableModelMapper.mapItemTableModelToItemRequestDTO(item))
      ),
      this.order().currency?.value.code
    )
  );

  constructor() {
    this.supplierChange$
      .pipe(
        switchMap(supplier => this.onSupplierChange(supplier)),
        takeUntilDestroyed()
      )
      .subscribe();

    effect(() => {
      const currentQuotePrice = this.quotePrice();
      console.log('Effect triggered. Current quote price:', currentQuotePrice);
      const priceFormControl = this.formGroup().get('quote_price');
      if (priceFormControl) {
        priceFormControl.setValue(currentQuotePrice);
      }
    });
  }

  ngOnInit() {
    patchAutocompleteOptions(
      this.formConfig,
      {
        currency: this.currencyService.getAllCurrenciesForAutocomplete(),
        supplier_id: this.supplierService.getAllSuppliersFormattedForAutocomplete(),
      },
      this.destroyRef
    );
  }

  ngOnChanges() {
    patchFormDefaultValues(this.formConfig, this.order());
    this.supplierChange$.next(this.order().supplier_id);
  }

  handleFieldChange(event: { field: string; value: unknown }) {
    if (event.field === 'supplier_id') {
      console.log('Supplier changed:', event.value);
      this.supplierChange$.next(event.value as SupplierOption);
    }
  }

  private onSupplierChange(supplier: SupplierOption) {
    const control = this.formGroup().get(CUSTOMER_FIELD);

    if (!supplier) {
      control?.setValue(null);
      control?.disable();
      this.patchCustomerField({ options: [NO_SUPPLIER_OPTION], editable: false });
      return EMPTY;
    }

    control?.enable();
    this.patchCustomerField({ editable: true });

    return this.supplierService
      .getCustomerIdsBySupplierIdFormattedForAutocomplete(supplier.value.id)
      .pipe(
        tap(options =>
          this.patchCustomerField({ options: options.length ? options : [NO_CUSTOMER_OPTION] })
        ),
        catchError(err => {
          console.error('Error fetching customer IDs:', err);
          control?.disable();
          this.patchCustomerField({ options: [], editable: false });
          return EMPTY;
        })
      );
  }

  /** Single place to update the customer_id field config immutably. */
  private patchCustomerField(patch: CustomerFieldPatch) {
    this.formConfig.update(config => ({
      ...config,
      fields: config.fields.map(field =>
        field.name === CUSTOMER_FIELD ? { ...field, ...patch } : field
      ),
    }));
  }
}
