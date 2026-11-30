import { Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { FormGroup, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { shareReplay, take } from 'rxjs';
import { SupplierResponseDTO } from '../../../../../../api-services-v2';
import {
  FormComponent,
  FormConfig,
} from '../../../../../../components/form-component/form-component.component';
import {
  ORDER_QUOTATION_FORM_CONFIG,
  QUOTE_ONLY_FIELDS,
  withoutQuoteFields,
} from '../../../../../../configs/order/order-quotation-config';
import { AutocompleteOption } from '../../../../../../form-config-patching/autocomplete-option';
import {
  patchAutocompleteOptions,
  patchFormDefaultValues,
} from '../../../../../../form-config-patching/form-config-patching.util';
import { SuppliersWrapperService } from '../../../../../../services/wrapper-services/suppliers-wrapper.service';
import { convertToISODateString } from '../../../../../../utils/time-conversion.utils';
import { normalizeQuotation, QuotationTableModel } from '../quotation-table-model';

type QuotationFormValue = Partial<Record<keyof QuotationTableModel, any>>;

@Component({
  selector: 'app-quotation-dialog',
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule, FormsModule, FormComponent],
  templateUrl: './quotation-dialog.component.html',
  styleUrl: './quotation-dialog.component.scss',
})
export class QuotationDialogComponent implements OnInit {
  private readonly dialogRef = inject(MatDialogRef<QuotationDialogComponent>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly suppliersService = inject(SuppliersWrapperService);

  // must be declared before `hasQuote`, which reads it
  private readonly quotationData: QuotationTableModel | null = inject(MAT_DIALOG_DATA);
  protected readonly isEditMode = signal(!!this.quotationData);

  protected readonly hasQuote = signal(this.quotationData?.has_quote ?? true);

  /** Full config. Options and defaults are patched here and survive toggling. */
  private readonly fullConfig = signal<FormConfig>(ORDER_QUOTATION_FORM_CONFIG);
  protected readonly quotationFormConfig = computed(() =>
    this.hasQuote() ? this.fullConfig() : withoutQuoteFields(this.fullConfig())
  );

  protected readonly quotationFormGroup = new FormGroup<QuotationFormValue>({});

  constructor() {
    // Stale required controls would keep the form invalid -> drop them without a quote.
    effect(() => {
      if (this.hasQuote()) return;
      for (const name of QUOTE_ONLY_FIELDS) this.quotationFormGroup.removeControl(name);
    });
  }

  ngOnInit(): void {
    const supplierOptions$ = this.suppliersService
      .getAllSuppliersFormattedForAutocomplete()
      .pipe(shareReplay(1));

    patchAutocompleteOptions(this.fullConfig, { company_name: supplierOptions$ }, this.destroyRef);

    const data = this.quotationData;
    if (data) {
      supplierOptions$.pipe(take(1)).subscribe(options => {
        const match = options.find(option => option.label === data.company_name);
        patchFormDefaultValues(this.fullConfig, {
          ...data,
          company_name: match ?? data.company_name,
        });
      });
    }
  }

  /** Fills the city with the supplier's town as soon as a supplier is selected. */
  protected handleFieldChange({ field, value }: { field: string; value: unknown }): void {
    if (field !== 'company_name') return;

    const option = value as AutocompleteOption<SupplierResponseDTO> | string | null | undefined;
    if (!option || typeof option === 'string') return; // free text: city stays editable

    // Opening the edit dialog must not overwrite the stored city
    if (option.label === this.quotationData?.company_name) return;

    this.suppliersService
      .getSupplierAddress(option.value.id)
      .then(address => this.quotationFormGroup.patchValue({ company_city: address?.town ?? '' }))
      .catch(error => console.error('Could not load supplier address:', error));
  }

  protected confirm(): void {
    if (!this.quotationFormGroup.valid) {
      this.quotationFormGroup.markAllAsTouched();
      return;
    }

    const formValue = this.quotationFormGroup.value;
    const hasQuote = this.hasQuote();
    const companyName =
      typeof formValue.company_name === 'string'
        ? formValue.company_name
        : (formValue.company_name?.label ?? '');

    this.dialogRef.close(
      normalizeQuotation({
        ...this.quotationData,
        company_name: companyName,
        company_city: formValue.company_city ?? '',
        has_quote: hasQuote,
        quote_date: hasQuote
          ? convertToISODateString(formValue.quote_date) || undefined
          : undefined,
        price: hasQuote ? Number(formValue.price) : undefined,
      })
    );
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}
