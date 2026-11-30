import {
  WrapOwnDTO,
  WrapRankedPersonDTO,
  WrapRankingsDTO,
  WrapResponseDTO,
} from '../../api-services-v2';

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
      orders_per_hour: hours({ 8: 4, 10: 11, 14: 9 }),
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
    open: {
      average_days: 34,
      longest_order: { id: 5, label: 'Roboterarm', days: 120 },
      open_count: 4,
      oldest_order: { id: 6, label: 'Laserdrucker', days: 88 },
    },
    usage: {
      most_mailed_order: { id: 7, label: 'Monitore', count: 5 },
      search_count: 42,
      top_search: { name: 'monitor', count: 9 },
      tool_time_ms: 151_200_000,
      request_count: 4200,
      saved_filter_count: 3,
    },
    previous: { order_count: 20, item_quantity: 300, volume: [{ currency: 'EUR', amount: 10000 }] },
    rankings: rankingsFixture(),
    ...rest,
  };
}

export function rankingsFixture(rankings: Partial<WrapRankingsDTO> = {}): WrapRankingsDTO {
  return {
    orders: people([80, 40, 24, 24, 10]),
    quantity: people([900, 500, 480, 100, 50]),
    volume: people([90000, 50000, 14320.5, 800, 100]),
    savings: people([2000, 900, 820]),
    speed: people([2.5, 4, 9.4]),
    participant_count: 14,
    order_count: 310,
    orders_per_month: [20, 30, 40, 20, 20, 20, 20, 30, 30, 30, 30, 20],
    suppliers: [{ name: 'Acme', count: 80 }],
    cost_centers: [{ name: 'Labor', count: 90 }],
    items: [{ name: 'Kabel', count: 12 }],
    ...rankings,
  };
}

export function hours(counts: Record<number, number>): number[] {
  return Array.from({ length: 24 }, (_, hour) => counts[hour] ?? 0);
}

/** The third person is always the current user. */
function people(values: number[]): WrapRankedPersonDTO[] {
  return values.map((value, i) => ({
    place: values.indexOf(value) + 1,
    name: i === 2 ? 'Dana Demo' : `Kollege ${i + 1}`,
    value,
    me: i === 2,
  }));
}
