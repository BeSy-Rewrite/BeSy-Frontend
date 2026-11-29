import { Validators } from '@angular/forms';
import { FormConfig } from '../components/form-component/form-component.component';
import { DOCUMENT_FIELD_NAMES } from '../display-name-mappings/document-names';

export const DOCUMENT_UPLOAD_FORM_CONFIG: FormConfig = {
  title: '',
  fields: [
    {
      name: 'comment',
      label: DOCUMENT_FIELD_NAMES.comment,
      type: 'textarea',
      required: true,
      validators: [Validators.maxLength(255)],
    },
    {
      name: 'date',
      label: DOCUMENT_FIELD_NAMES.document_date,
      type: 'date',
      required: false,
    },
  ],
};
