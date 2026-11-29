import { DocumentResponseDTO } from '../api-services-v2';

export const DOCUMENT_FIELD_NAMES: Record<keyof DocumentResponseDTO, string> = {
  order_id: 'Bestellung',
  id: 'Dokumenten-ID',
  document_date: 'Dokumentdatum',
  comment: 'Beschreibung',
  created_at: 'Erstellungsdatum',
  paperless_id: 'Paperless ID',
  state: 'Status',
  error_code: 'Fehlercode',
  result_message: 'Details',
  version: 'Version',
};
