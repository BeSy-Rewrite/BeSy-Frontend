import { Validators } from '@angular/forms';
import { FormConfig, FormField } from '../../components/form-component/form-component.component';

export const QUOTE_ONLY_FIELDS = ['quote_date', 'price'] as const;

const commonFields: FormField[] = [
  {
    name: 'company_name',
    label: 'Unternehmensname',
    type: 'autocomplete',
    required: true,
    editable: true,
    options: [], // patched with suppliers in the dialog
    filterable: true,
    emitAsSignal: true,
    requireSelection: false,
    tooltip: 'Der Name des Unternehmens, welches das Vergleichsangebot abgegeben hat.',
  },
  {
    name: 'company_city',
    label: 'Unternehmensstadt',
    type: 'text',
    required: true,
    editable: true,
    defaultValue: '',
  },
];

const quoteFields: FormField[] = [
  {
    name: 'quote_date',
    label: 'Datum des Vergleichsangebots',
    type: 'date',
    required: true,
    editable: true,
  },
  {
    name: 'price',
    label: 'Preis (netto)',
    type: 'number',
    required: true,
    editable: true,
    validators: [Validators.min(0.01)],
  },
];

export const ORDER_QUOTATION_FORM_CONFIG: FormConfig = {
  fields: [...commonFields, ...quoteFields],
};

/** Same config without the fields that only exist when `has_quote` is true. */
export function withoutQuoteFields(config: FormConfig): FormConfig {
  const hidden: readonly string[] = QUOTE_ONLY_FIELDS;
  return { ...config, fields: config.fields.filter(field => !hidden.includes(field.name)) };
}
