import { HttpErrorResponse } from '@angular/common/http';
import { DocumentResponseDTO } from '../../api-services-v2';

type ErrorCode = NonNullable<DocumentResponseDTO['error_code']>;

export const DOCUMENT_ERROR_TEXTS: Record<ErrorCode, string> = {
  DUPLICATE: 'Diese Datei existiert bereits in Paperless, konnte aber nicht verknüpft werden.',
  DUPLICATE_IN_TRASH:
    'Diese Datei existiert bereits in Paperless, wurde dort aber gelöscht (Papierkorb). ' +
    'Bitte stellen Sie das Dokument in Paperless wieder her oder wenden Sie sich an die Administration. ' +
    'Laden Sie die Datei danach erneut hoch.',
  ENCRYPTED: 'Die Datei ist passwortgeschützt.',
  UNSUPPORTED_TYPE: 'Dieser Dateityp wird nicht unterstützt.',
  UNREADABLE: 'Die Datei ist beschädigt oder konnte nicht gelesen werden.',
  TIMEOUT:
    'Die Verarbeitung in Paperless dauert ungewöhnlich lange. Bitte laden Sie die Datei erneut hoch.',
  UPLOAD_INTERRUPTED: 'Der Upload wurde unterbrochen. Bitte laden Sie die Datei erneut hoch.',
  UNKNOWN: 'Die Verarbeitung ist fehlgeschlagen.',
};

export function documentErrorText(code?: ErrorCode): string {
  return code ? DOCUMENT_ERROR_TEXTS[code] : DOCUMENT_ERROR_TEXTS.UNKNOWN;
}

/** Short status for the table. */
export function documentStatusText(doc: DocumentResponseDTO): string {
  switch (doc.state) {
    case 'PROCESSING':
      return 'Wird verarbeitet …';
    case 'COMPLETED':
      return 'Datei verknüpft';
    case 'FAILED':
      return doc.paperless_id
        ? 'Fehlgeschlagen (vorherige Datei bleibt verknüpft)'
        : 'Fehlgeschlagen';
    default:
      return 'Keine Datei';
  }
}

/** Tooltip of the status cell: readable reason first, raw Paperless text only as detail. */
export function documentStatusTooltip(doc: DocumentResponseDTO): string | undefined {
  if (doc.state !== 'FAILED') {
    return undefined;
  }
  const detail = doc.result_message ? `\n\nDetails: ${doc.result_message}` : '';
  return documentErrorText(doc.error_code) + detail;
}

/** Message of the backend's error body ({ message, code, detail }), with a fallback for proxies/network errors. */
export function describeHttpError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Keine Verbindung zum Server.';
    }
    if (typeof error.error?.message === 'string' && error.error.message) {
      return error.error.message;
    }
    if (error.status === 413) {
      return 'Die Datei ist zu groß (maximal 10 MB).';
    }
  }
  return fallback;
}

/** Accepts a Luxon DateTime, a Date or an ISO string and returns yyyy-MM-dd. */
export function toIsoDate(value: unknown): string | undefined {
  if (!value) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  const luxon = value as { toISODate?: () => string | null };
  if (typeof luxon.toISODate === 'function') {
    return luxon.toISODate() ?? undefined;
  }
  if (value instanceof Date) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  return undefined;
}
