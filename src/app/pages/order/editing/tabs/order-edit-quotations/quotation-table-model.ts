import { QuotationRequestDTO, QuotationResponseDTO } from '../../../../../api-services-v2';

export interface QuotationTableModel {
  position?: number;
  /** Backend identifier. `undefined` means the quotation has not been saved yet. */
  index?: number;
  company_name: string;
  company_city: string;
  /** ISO date (YYYY-MM-DD) */
  quote_date?: string;
  price?: number;
  has_quote: boolean;
}

/**
 * Invariant: `has_quote === true` -> `quote_date` and `price` are set,
 * `has_quote === false` -> both are `undefined`.
 * Keys are set explicitly to `undefined`, so a later `{ ...old, ...new }` cannot keep stale values.
 */
export function normalizeQuotation(quotation: QuotationTableModel): QuotationTableModel {
  return quotation.has_quote
    ? quotation
    : { ...quotation, quote_date: undefined, price: undefined };
}

export function mapResponseToTableModel(quotations: QuotationResponseDTO[]): QuotationTableModel[] {
  return [...quotations]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((quotation, i) =>
      normalizeQuotation({
        position: i + 2, // +2 because the main offer is position 1 (governed by the PDF)
        index: quotation.index,
        company_name: quotation.company_name,
        company_city: quotation.company_city,
        quote_date: quotation.quote_date ?? undefined, // API may send null
        price: quotation.price ?? undefined,
        has_quote: quotation.has_quote,
      })
    );
}

export function mapTableModelToRequestDTO(quotation: QuotationTableModel): QuotationRequestDTO {
  const { company_name, company_city, quote_date, price, has_quote } =
    normalizeQuotation(quotation);
  return { company_name, company_city, quote_date, price, has_quote };
}
