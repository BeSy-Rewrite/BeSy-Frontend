import { WrapOwnDTO, WrapRankingsDTO, WrapResponseDTO } from '../../api-services-v2';

/** Complete wrap for specs, single parts can be overridden. */
export function wrapFixture(
  own: Partial<WrapOwnDTO> = {},
  rest: Partial<Omit<WrapResponseDTO, 'own'>> = {}
): WrapResponseDTO {
  return {
    year: 2025,
    in_progress: false,
    own: {
      order_count: 24,
      draft_count: 2,
      placed_count: 18,
      position_count: 60,
      item_quantity: 480,
      orders_per_month: [1, 2, 6, 2, 2, 1, 0, 3, 2, 2, 2, 1],
      orders_per_weekday: [8, 5, 4, 4, 3, 0, 0],
      volume: [
        { currency: 'EUR', amount: 14320.5 },
        { currency: 'USD', amount: 700 },
      ],
      first_order: { id: 1, label: 'Kabel', date: '2025-01-08' },
      top_suppliers: [
        { name: 'Acme', count: 9 },
        { name: 'Bolt', count: 4 },
      ],
      supplier_count: 7,
      new_suppliers: ['Bolt'],
      top_cost_centers: [{ name: 'Labor', count: 20 }],
      top_items: [{ name: 'Widerstand', count: 200 }],
      biggest_order: { id: 2, label: 'Oszilloskop', amount: 3100, currency: 'EUR' },
      fastest_order: { id: 3, label: 'Schrauben', days: 0.5 },
      slowest_order: { id: 4, label: 'Server', days: 41 },
      average_days: 9.4,
      quotation_count: 11,
      savings: 820,
      document_count: 30,
      mail_count: 12,
      ...own,
    },
    previous: { order_count: 20, item_quantity: 300, volume: [{ currency: 'EUR', amount: 10000 }] },
    rankings: rankingsFixture(),
    ...rest,
  };
}

export function rankingsFixture(rankings: Partial<WrapRankingsDTO> = {}): WrapRankingsDTO {
  return {
    orders: { place: 3, participants: 14 },
    quantity: { place: 1, participants: 14 },
    volume: { place: 5, participants: 12 },
    speed: { place: 2, participants: 9 },
    participant_count: 14,
    order_count: 310,
    orders_per_month: [20, 30, 40, 20, 20, 20, 20, 30, 30, 30, 30, 20],
    suppliers: [{ name: 'Acme', count: 80 }],
    cost_centers: [{ name: 'Labor', count: 90 }],
    items: [{ name: 'Kabel', count: 12 }],
    ...rankings,
  };
}
