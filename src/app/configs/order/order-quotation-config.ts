import { FormConfig, FormField } from '../../components/form-component/form-component.component';

const title = 'Neuen Artikel hinzufügen';
const commonFields: FormField[] = [
  {
    name: 'index',
    label: 'Index',
    type: 'number',
    required: true,
  },
  {
    name: 'company_name',
    label: 'Firmenname',
    type: 'text',
    required: true,
  },
  {
    name: 'company_city',
    label: 'Firmenstadt',
    type: 'text',
    required: true,
  },
];

export const ORDER_QUOTATION_FORM_CONFIG: FormConfig = {
  title,
  fields: [
    ...commonFields,
    {
      name: 'quote_date',
      label: 'Angebotsdatum',
      type: 'date',
      required: true,
    },
    {
      name: 'price',
      label: 'Preis',
      type: 'number',
      required: true,
    },
  ],
};

export const ORDER_QUOTATION_NO_QUOTE_FORM_CONFIG: FormConfig = {
  title,
  fields: [...commonFields],
};
