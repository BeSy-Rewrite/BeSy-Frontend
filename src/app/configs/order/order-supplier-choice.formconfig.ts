import { FormConfig } from '../../components/form-component/form-component.component';

export const OTHER_REASONS_FLAG = 'flag_decision_other_reasons';
export const OTHER_REASONS_DESCRIPTION = 'decision_other_reasons_description';

export const ORDER_SUPPLIER_CHOICE_OTHER_REASONS_FIELD: FormConfig['fields'][number] = {
  name: OTHER_REASONS_DESCRIPTION,
  label: 'Begründung',
  type: 'textarea',
  required: true,
  defaultValue: '',
};

export const ORDER_SUPPLIER_CHOICE_FORM_CONFIG: FormConfig = {
  title: 'Lieferantenauswahl begründen',
  fields: [
    {
      name: 'flag_decision_cheapest_offer',
      label: 'Günstigstes Angebot',
      type: 'checkbox',
      required: false,
      defaultValue: false,
    },
    {
      name: 'flag_decision_most_economical_offer',
      label: 'Wirtschaftlichstes Angebot',
      type: 'checkbox',
      required: false,
      defaultValue: false,
    },
    {
      name: 'flag_decision_sole_supplier',
      label: 'Einziger Lieferant',
      type: 'checkbox',
      required: false,
      defaultValue: false,
    },
    {
      name: 'flag_decision_contract_partner',
      label: 'Vertragspartner',
      type: 'checkbox',
      required: false,
      defaultValue: false,
    },
    {
      name: 'flag_decision_preferred_supplier_list',
      label: 'Lieferant aus der Vorzugsliste',
      type: 'checkbox',
      required: false,
      defaultValue: false,
    },
    {
      name: 'flag_decision_other_reasons',
      label: 'Sonstiger Grund',
      type: 'checkbox',
      required: false,
      defaultValue: false,
      emitAsSignal: true,
      tooltip: 'Wenn kein anderer Grund zutrifft, kann hier ein sonstiger Grund angegeben werden.',
    },
  ],
};
