import { Validators } from '@angular/forms';
import { FormConfig } from '../../components/form-component/form-component.component';

export const ORDER_MAIN_OFFER_FORM_CONFIG: FormConfig = {
  title: 'Hauptangebot festlegen',
  fields: [
    {
      name: 'quote_number',
      label: 'Angebotsnummer',
      type: 'text',
      required: false,
      editable: true,
      validators: [Validators.maxLength(100)],
      tooltip:
        'Die Angebotsnummer ist eine vom Lieferanten vergebene Nummer, die das Angebot eindeutig identifiziert.',
    },
    {
      name: 'supplier_id',
      label: 'Lieferant',
      type: 'autocomplete',
      requireSelection: true,
      required: false,
      filterable: true,
      // Will be loaded from suppliers api
      options: [],
      editable: true,
      emitAsSignal: true,
      tooltip: 'Der Lieferant ist das Unternehmen, bei dem die Bestellung aufgegeben wird.',
    },
    {
      name: 'customer_id',
      label: 'Kundennummer',
      type: 'select',
      required: false,
      // Will be loaded from API: customersId
      options: [{ label: 'Bitte wählen sie zuerst einen Lieferanten aus.', value: undefined }],
      editable: true,
      tooltip:
        'Die Kundennummer wird vom Lieferanten vergeben und dient der eindeutigen Identifikation bei diesem Lieferanten.',
    },
    {
      name: 'quote_price',
      label: 'Preis des Hauptangebots (netto)',
      type: 'text',
      required: false,
      editable: true,
      //validators: [Validators.pattern('^\\d+,\\d{2}$')]
      tooltip:
        'Der Preis des Hauptangebots ist der Gesamtpreis (netto) des Angebots, welches für die Bestellung zugrunde gelegt wird.',
    },
    {
      name: 'currency_short',
      label: 'Währung',
      type: 'autocomplete',
      requireSelection: true,
      required: false,
      filterable: true,
      // Will be loaded from currencies api
      options: [],
      editable: true,
      tooltip: 'Die Währung, in welcher der Preis des Hauptangebots angegeben ist.',
      defaultValue: [],
      emitAsSignal: true,
    },
    {
      name: 'quote_date',
      label: 'Datum des Hauptangebots',
      type: 'date',
      required: false,
      editable: true,
    },
    {
      name: 'comment_for_supplier',
      label: 'Kommentar',
      type: 'textarea',
      required: false,
      editable: true,
      validators: [Validators.maxLength(255)],
    },
  ],
};
