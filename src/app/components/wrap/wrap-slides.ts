import { WrapOwnDTO, WrapPlaceDTO, WrapRankedDTO, WrapResponseDTO } from '../../api-services-v2';
import {
  formatCount,
  formatDate,
  formatDays,
  formatMoney,
  formatNumber,
  WrapValue,
} from './wrap-format';

export type WrapTone = 'navy' | 'red' | 'sky' | 'sand';

export interface WrapBar {
  label: string;
  value: number;
  highlight: boolean;
}

export interface WrapListRow {
  name: string;
  value: string;
}

/** One statistic of the year in review. The story, the overview and the share image all show the same slide. */
export interface WrapSlide {
  id: string;
  section: 'own' | 'ranking';
  tone: WrapTone;
  title: string;
  value?: WrapValue;
  headline?: string;
  lines: string[];
  bars?: WrapBar[];
  list?: WrapListRow[];
  place?: WrapPlaceDTO;
  orderId?: number;
  shareable: boolean;
}

type Draft = Omit<WrapSlide, 'section' | 'tone' | 'lines' | 'shareable'> &
  Partial<Pick<WrapSlide, 'lines' | 'shareable'>>;

const MONTHS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];
const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const TONES: WrapTone[] = ['navy', 'red', 'sky', 'sand'];

/** Builds the slides in presentation order. Statistics without data are left out. */
export function buildWrapSlides(wrap: WrapResponseDTO): WrapSlide[] {
  if (wrap.own.order_count === 0) return [];

  const own = ownSlides(wrap).map(draft => ({ ...draft, section: 'own' as const }));
  const rankings = rankingSlides(wrap).map(draft => ({ ...draft, section: 'ranking' as const }));
  // the summary closes the presentation, whether or not there are rankings
  const last = {
    ...outro(wrap),
    section: rankings.length > 0 ? ('ranking' as const) : ('own' as const),
  };

  return [...own, ...rankings, last].map((draft, i) => ({
    lines: [],
    shareable: true,
    ...draft,
    tone: TONES[i % TONES.length],
  }));
}

function ownSlides(wrap: WrapResponseDTO): Draft[] {
  const { own } = wrap;
  return [
    {
      id: 'intro',
      title: `Dein Bestelljahr ${wrap.year}`,
      headline: 'Los geht’s',
      lines: [
        wrap.in_progress
          ? 'Das Jahr läuft noch, das hier ist dein Zwischenstand.'
          : 'Alles, was du in diesem Jahr bestellt hast.',
      ],
      shareable: false,
    },
    ...orderSlides(own),
    ...timeSlides(own),
    ...moneySlides(own),
    ...sourceSlides(own),
    ...processSlides(own),
    ...previousSlide(wrap),
  ];
}

function orderSlides(own: WrapOwnDTO): Draft[] {
  const slides: Draft[] = [
    {
      id: 'orders',
      title: 'So viel hast du angelegt',
      value: orderValue(own.order_count),
      lines: own.draft_count > 0 ? [`Noch in Bearbeitung: ${formatNumber(own.draft_count)}`] : [],
    },
  ];
  if (own.first_order) {
    slides.push({
      id: 'first',
      title: 'Damit fing das Jahr an',
      headline: own.first_order.label,
      lines: [`Angelegt am ${formatDate(own.first_order.date)}`],
      orderId: own.first_order.id,
    });
  }
  if (own.item_quantity > 0) {
    slides.push({
      id: 'items',
      title: 'So viele Artikel waren dabei',
      value: { kind: 'count', amount: own.item_quantity, one: 'Stück', many: 'Stück' },
      lines: [`Verteilt auf ${formatCount(own.position_count, 'Position', 'Positionen')}.`],
    });
  }
  if (own.placed_count > 0) {
    slides.push({
      id: 'placed',
      title: 'An Lieferanten verschickt',
      value: orderValue(own.placed_count),
      lines: [`Von ${formatOrders(own.order_count)} in diesem Jahr.`],
    });
  }
  return slides;
}

function timeSlides(own: WrapOwnDTO): Draft[] {
  const month = peak(own.orders_per_month);
  const weekday = peak(own.orders_per_weekday);
  return [
    {
      id: 'months',
      title: 'Dein stärkster Monat',
      headline: MONTHS[month],
      lines: [formatOrders(own.orders_per_month[month])],
      bars: bars(own.orders_per_month, MONTHS, 1),
    },
    {
      id: 'weekdays',
      title: 'Dein liebster Bestelltag',
      headline: WEEKDAYS[weekday],
      lines: [formatOrders(own.orders_per_weekday[weekday])],
      bars: bars(own.orders_per_weekday, WEEKDAYS, 2),
    },
  ];
}

function moneySlides(own: WrapOwnDTO): Draft[] {
  const slides: Draft[] = [];
  const [main, ...others] = own.volume;
  if (main) {
    slides.push({
      id: 'volume',
      title: 'Volumen deiner genehmigten Bestellungen',
      value: { kind: 'money', amount: main.amount, currency: main.currency },
      lines: [
        ...others.map(money => `Dazu ${formatMoney(money.amount, money.currency)}`),
        'Netto, nach Hauptangebot.',
      ],
    });
  }
  if (own.biggest_order) {
    slides.push({
      id: 'biggest',
      title: 'Deine größte Bestellung',
      value: {
        kind: 'money',
        amount: own.biggest_order.amount,
        currency: own.biggest_order.currency,
      },
      lines: [own.biggest_order.label],
      orderId: own.biggest_order.id,
    });
  }
  if (own.quotation_count > 0) {
    slides.push({
      id: 'quotations',
      title: 'Du hast Preise verglichen',
      value: {
        kind: 'count',
        amount: own.quotation_count,
        one: 'Vergleichsangebot',
        many: 'Vergleichsangebote',
      },
    });
  }
  if (own.savings > 0) {
    slides.push({
      id: 'savings',
      title: 'Durch Vergleichen gespart',
      value: { kind: 'money', amount: own.savings, currency: 'EUR' },
      lines: ['Gegenüber dem jeweils teuersten Vergleichsangebot.'],
    });
  }
  return slides;
}

function sourceSlides(own: WrapOwnDTO): Draft[] {
  const slides: Draft[] = [];
  if (own.top_suppliers.length > 0) {
    slides.push({
      id: 'suppliers',
      title: 'Hier hast du am häufigsten bestellt',
      headline: own.top_suppliers[0].name,
      lines: [`Insgesamt bei ${formatCount(own.supplier_count, 'Lieferant', 'Lieferanten')}.`],
      list: list(own.top_suppliers, formatOrders),
    });
  }
  if (own.new_suppliers.length > 0) {
    slides.push({
      id: 'new-suppliers',
      title: 'Zum ersten Mal bestellt bei',
      value: {
        kind: 'count',
        amount: own.new_suppliers.length,
        one: 'Lieferant',
        many: 'Lieferanten',
      },
      lines: own.new_suppliers.slice(0, 3),
    });
  }
  if (own.top_cost_centers.length > 0) {
    slides.push({
      id: 'cost-centers',
      title: 'Deine wichtigste Kostenstelle',
      headline: own.top_cost_centers[0].name,
      list: list(own.top_cost_centers, formatOrders),
    });
  }
  if (own.top_items.length > 0) {
    slides.push({
      id: 'top-items',
      title: 'Davon brauchtest du am meisten',
      headline: own.top_items[0].name,
      list: list(own.top_items, n => formatCount(n, 'Stück', 'Stück')),
    });
  }
  return slides;
}

function processSlides(own: WrapOwnDTO): Draft[] {
  const slides: Draft[] = [];
  if (own.average_days !== null) {
    slides.push({
      id: 'average',
      title: 'Vom Anlegen bis zum Versand',
      value: { kind: 'days', amount: own.average_days },
      lines: ['Im Durchschnitt über deine versendeten Bestellungen.'],
    });
  }
  if (own.fastest_order) {
    slides.push({
      id: 'fastest',
      title: 'Deine schnellste Bestellung',
      headline: formatDays(own.fastest_order.days),
      lines: [own.fastest_order.label],
      orderId: own.fastest_order.id,
    });
  }
  if (own.slowest_order && own.slowest_order.id !== own.fastest_order?.id) {
    slides.push({
      id: 'slowest',
      title: 'Hier war Geduld gefragt',
      headline: formatDays(own.slowest_order.days),
      lines: [own.slowest_order.label],
      orderId: own.slowest_order.id,
    });
  }
  if (own.mail_count > 0) {
    slides.push({
      id: 'mails',
      title: 'Zu deinen Bestellungen verschickt',
      value: { kind: 'count', amount: own.mail_count, one: 'Mail', many: 'Mails' },
    });
  }
  if (own.document_count > 0) {
    slides.push({
      id: 'documents',
      title: 'Sauber abgelegt',
      value: { kind: 'count', amount: own.document_count, one: 'Dokument', many: 'Dokumente' },
    });
  }
  return slides;
}

function previousSlide(wrap: WrapResponseDTO): Draft[] {
  if (!wrap.previous) return [];
  const before = wrap.previous.order_count;
  const period = wrap.in_progress ? `im selben Zeitraum ${wrap.year - 1}` : `${wrap.year - 1}`;
  return [
    {
      id: 'previous',
      title: 'Im Vergleich zum Vorjahr',
      value: { kind: 'percent', amount: ((wrap.own.order_count - before) / before) * 100 },
      lines: [`${formatOrders(wrap.own.order_count)}, ${period} waren es ${formatNumber(before)}.`],
    },
  ];
}

function rankingSlides(wrap: WrapResponseDTO): Draft[] {
  const { rankings } = wrap;
  if (!rankings) return [];
  const month = peak(rankings.orders_per_month);
  const slides: Draft[] = [
    {
      id: 'rank-intro',
      title: 'Und wo stehst du?',
      headline: 'Die Rankings',
      lines: [
        `${formatNumber(rankings.participant_count)} Personen haben ${wrap.year} bestellt.`,
        'Du siehst nur deinen eigenen Platz, und nur du siehst ihn.',
      ],
      shareable: false,
    },
    ...placeSlide('rank-orders', 'Meiste Bestellungen', rankings.orders),
    ...placeSlide('rank-quantity', 'Meiste Artikel', rankings.quantity),
    ...placeSlide('rank-volume', 'Höchstes Volumen in Euro', rankings.volume),
    ...placeSlide('rank-speed', 'Schnellster Versand im Schnitt', rankings.speed),
    {
      id: 'all-months',
      title: 'Der stärkste Monat von allen',
      headline: MONTHS[month],
      lines: [
        `${formatOrders(rankings.orders_per_month[month])} von ${formatNumber(rankings.order_count)} im Jahr.`,
      ],
      bars: bars(rankings.orders_per_month, MONTHS, 1),
    },
  ];
  const tops: [string, string, WrapRankedDTO[]][] = [
    ['all-suppliers', 'Die beliebtesten Lieferanten', rankings.suppliers],
    ['all-cost-centers', 'Die aktivsten Kostenstellen', rankings.cost_centers],
    ['all-items', 'Die gefragtesten Artikel', rankings.items],
  ];
  for (const [id, title, ranked] of tops) {
    if (ranked.length > 0) {
      slides.push({ id, title, headline: ranked[0].name, list: list(ranked, formatOrders) });
    }
  }
  return slides;
}

function placeSlide(id: string, title: string, place: WrapPlaceDTO | null): Draft[] {
  return place ? [{ id, title, place, lines: [`Von ${place.participants} Personen.`] }] : [];
}

function outro({ own, year }: WrapResponseDTO): Draft {
  const rows: WrapListRow[] = [{ name: 'Bestellungen', value: formatNumber(own.order_count) }];
  if (own.item_quantity > 0) {
    rows.push({ name: 'Artikel', value: formatNumber(own.item_quantity) });
  }
  if (own.volume.length > 0) {
    const { amount, currency } = own.volume[0];
    rows.push({ name: 'Volumen', value: formatMoney(amount, currency) });
  }
  rows.push({ name: 'Stärkster Monat', value: MONTHS[peak(own.orders_per_month)] });
  if (own.top_suppliers.length > 0) {
    rows.push({ name: 'Top-Lieferant', value: own.top_suppliers[0].name });
  }
  return { id: 'outro', title: `Das war dein ${year}`, headline: 'Auf einen Blick', list: rows };
}

function formatOrders(count: number): string {
  return formatCount(count, 'Bestellung', 'Bestellungen');
}

function orderValue(amount: number): WrapValue {
  return { kind: 'count', amount, one: 'Bestellung', many: 'Bestellungen' };
}

function peak(values: number[]): number {
  return values.indexOf(Math.max(...values));
}

function bars(values: number[], labels: string[], labelLength: number): WrapBar[] {
  const highest = peak(values);
  return values.map((value, i) => ({
    label: labels[i].slice(0, labelLength),
    value,
    highlight: i === highest,
  }));
}

function list(ranked: WrapRankedDTO[], format: (count: number) => string): WrapListRow[] {
  return ranked.map(entry => ({ name: entry.name, value: format(entry.count) }));
}
