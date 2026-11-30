import {
  OrderStatus,
  WrapActivityDTO,
  WrapOpenDTO,
  WrapOwnDTO,
  WrapPersonCountsDTO,
  WrapRankedDTO,
  WrapRankedPersonDTO,
  WrapRankingsDTO,
  WrapResponseDTO,
  WrapUsageDTO,
} from '../../api-services-v2';
import { STATE_DISPLAY_NAMES } from '../../display-name-mappings/status-names';
import {
  formatCount,
  formatDate,
  formatDays,
  formatMoney,
  formatNumber,
  formatWrapValue,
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

export interface WrapRankingRow {
  place: number;
  name: string;
  value: string;
  me: boolean;
}

export interface WrapMatrixRow {
  label: string;
  cells: number[];
  me: boolean;
}

/** Figures by row and column, shown as a heat map. */
export interface WrapMatrix {
  columns: string[];
  rows: WrapMatrixRow[];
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
  /** Complete ranking, best first. The first three entries are emphasized. */
  ranking?: WrapRankingRow[];
  /** Place of the user in the ranking, shown big in the upper right corner. */
  myPlace?: number;
  matrix?: WrapMatrix;
  /** Same figure of the previous year, shown small below the value. */
  compare?: string;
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
/** In the order of the backend. */
const APPROVALS = ['RZ/EDV', 'Möbel', 'Möbelraum', 'Geräteraum', 'Bau', 'Medien'];
const REASONS = [
  'Günstigstes Angebot',
  'Wirtschaftlichstes Angebot',
  'Einziger Lieferant',
  'Vertragspartner',
  'Vorzugsliste',
  'Sonstiger Grund',
];
const SHORT_REASONS = [
  'Günstigstes',
  'Wirtschaftl.',
  'Einziger',
  'Vertrag',
  'Vorzugsliste',
  'Sonstiges',
];
const STATUSES: OrderStatus[] = [
  OrderStatus.IN_PROGRESS,
  OrderStatus.COMPLETED,
  OrderStatus.APPROVALS_RECEIVED,
  OrderStatus.DEKAN_PENDING,
  OrderStatus.APPROVED,
  OrderStatus.REJECTED,
  OrderStatus.SENT,
  OrderStatus.SETTLED,
  OrderStatus.ARCHIVED,
];
const SHORT_STATUSES = [
  'Bearbeitung',
  'Fertig',
  'Erhalten',
  'Angefordert',
  'Genehmigt',
  'Abgelehnt',
  'Abgesendet',
  'Abgeschl.',
  'Archiviert',
];
/** Statistics of a single moment, a comparison with another year would not mean anything. */
const NOT_COMPARABLE = ['intro', 'first', 'open-oldest', 'previous', 'saved-filters', 'statuses'];
const OFFICE_HOURS = { first: 7, last: 18 };
const MS_PER_HOUR = 3_600_000;
const TONES: WrapTone[] = ['navy', 'red', 'sky', 'sand'];

/** Builds the slides in presentation order. Statistics without data are left out. */
export function buildWrapSlides(wrap: WrapResponseDTO): WrapSlide[] {
  if (wrap.own.order_count === 0) return [];

  const own = withComparison(ownSlides(wrap), wrap).map(draft => ({
    ...draft,
    section: 'own' as const,
  }));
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
    ...hourSlide(own),
    ...weekSlide(wrap.activity),
    ...moneySlides(own),
    ...sourceSlides(own),
    ...processSlides(own),
    ...openSlides(wrap.open),
    ...statusSlide(wrap),
    ...activitySlides(wrap),
    ...usageSlides(wrap.usage),
    ...previousSlide(wrap),
  ];
}

/** The previous year consists of the same slides, so every figure finds its counterpart by id. */
function withComparison(slides: Draft[], wrap: WrapResponseDTO): Draft[] {
  if (!wrap.previous) return slides;
  const before = new Map(
    ownSlides({ ...wrap, ...wrap.previous, previous: null }).map(slide => [slide.id, slide])
  );
  const label = wrap.in_progress ? 'Vorjahr bis heute' : 'Vorjahr';
  return slides.map(slide => {
    const other = before.get(slide.id);
    if (!other || NOT_COMPARABLE.includes(slide.id)) return slide;
    if (!slide.value || !other.value) {
      return other.headline ? { ...slide, compare: `${label}: ${other.headline}` } : slide;
    }
    const change = percentChange(slide.value, other.value);
    const suffix = change ? ` (${change})` : '';
    return { ...slide, compare: `${label}: ${formatWrapValue(other.value)}${suffix}` };
  });
}

function percentChange(now: WrapValue, before: WrapValue): string | undefined {
  const currency = (value: WrapValue) => (value.kind === 'money' ? value.currency : undefined);
  if (currency(now) !== currency(before) || before.amount === 0) return undefined;
  const amount = ((now.amount - before.amount) / before.amount) * 100;
  return formatWrapValue({ kind: 'percent', amount });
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

function hourSlide(own: WrapOwnDTO): Draft[] {
  const hour = peak(own.orders_per_hour);
  const count = own.orders_per_hour[hour];
  if (count === 0) return [];
  return [
    {
      id: 'hours',
      title: 'Deine liebste Bestellzeit',
      headline: `${hour} bis ${(hour + 1) % 24} Uhr`,
      lines: [formatOrders(count)],
      bars: own.orders_per_hour.map((value, i) => ({
        label: i % 6 === 0 ? String(i) : '',
        value,
        highlight: i === hour,
      })),
    },
  ];
}

function weekSlide(activity: WrapActivityDTO): Draft[] {
  const week = activity.orders_per_weekday_hour;
  const highest = Math.max(...week.flat());
  if (highest === 0) return [];
  const day = week.findIndex(hours => hours.includes(highest));
  const hour = week[day].indexOf(highest);
  const used = week.flatMap(hours => hours.flatMap((count, h) => (count > 0 ? [h] : [])));
  const first = Math.min(OFFICE_HOURS.first, ...used);
  const last = Math.max(OFFICE_HOURS.last, ...used);
  return [
    {
      id: 'week-matrix',
      title: 'Dein Bestellrhythmus',
      headline: `${WEEKDAYS[day]}, ${hour} bis ${(hour + 1) % 24} Uhr`,
      lines: [formatOrders(highest)],
      matrix: {
        columns: Array.from({ length: last - first + 1 }, (_, i) => String(first + i)),
        rows: week.map((hours, i) => ({
          label: WEEKDAYS[i].slice(0, 2),
          cells: hours.slice(first, last + 1),
          me: false,
        })),
      },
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
      list: list(own.top_items, formatPieces),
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
      lines: ['Im Durchschnitt aller versendeten Bestellungen.'],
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

function openSlides(open: WrapOpenDTO): Draft[] {
  const slides: Draft[] = [];
  if (open.average_days !== null) {
    slides.push({
      id: 'open-average',
      title: 'So lange war eine Bestellung im Schnitt offen',
      value: { kind: 'days', amount: open.average_days },
      lines: ['Vom Anlegen bis zur Abrechnung.'],
    });
  }
  if (open.longest_order) {
    slides.push({
      id: 'open-longest',
      title: 'Am längsten offen war',
      headline: formatDays(open.longest_order.days),
      lines: [open.longest_order.label],
      orderId: open.longest_order.id,
    });
  }
  if (open.oldest_order) {
    const { open_count } = open;
    slides.push({
      id: 'open-oldest',
      title: 'Wartet am längsten auf den Abschluss',
      headline: formatDays(open.oldest_order.days),
      lines: [
        `Offen ${open_count === 1 ? 'ist' : 'sind'} noch ${formatOrders(open_count)}.`,
        open.oldest_order.label,
      ],
      orderId: open.oldest_order.id,
    });
  }
  return slides;
}

function statusSlide({ activity, own }: WrapResponseDTO): Draft[] {
  const statuses = activity.statuses
    .map((count, i) => ({ name: STATE_DISPLAY_NAMES.get(STATUSES[i]) ?? STATUSES[i], count }))
    .filter(status => status.count > 0)
    .sort((a, b) => b.count - a.count);
  if (statuses.length === 0) return [];
  return [
    {
      id: 'statuses',
      title: 'So steht es gerade um die Bestellungen',
      headline: statuses[0].name,
      lines: [`${formatNumber(statuses[0].count)} von ${formatOrders(own.order_count)}.`],
      list: list(statuses, formatNumber),
    },
  ];
}

function activitySlides({ activity, own, rankings }: WrapResponseDTO): Draft[] {
  const slides: Draft[] = [];
  if (activity.recipients.length > 0) {
    slides.push({
      id: 'recipients',
      title: 'Für sie hast du am meisten bestellt',
      headline: activity.recipients[0].name,
      list: list(activity.recipients, formatOrders),
    });
  }
  if (activity.status_change_count > 0) {
    const average = activity.status_change_count / own.order_count;
    slides.push({
      id: 'status-changes',
      title: 'So oft hat sich ein Status geändert',
      value: {
        kind: 'count',
        amount: activity.status_change_count,
        one: 'Änderung',
        many: 'Änderungen',
      },
      lines: [`Im Schnitt ${formatDecimal(average)} pro Bestellung.`],
      list: activity.most_changed_orders.map(({ label, count }) => ({
        name: label,
        value: formatChanges(count),
      })),
    });
  }
  const approvals = sum(activity.approvals);
  if (approvals > 0) {
    slides.push({
      id: 'approvals',
      title: 'Eingeholte Freigaben',
      value: { kind: 'count', amount: approvals, one: 'Freigabe', many: 'Freigaben' },
      matrix: ownAndAverage(activity.approvals, rankings),
    });
  }
  if (sum(activity.reasons) > 0) {
    const reasons = activity.reasons
      .map((count, i) => ({ name: REASONS[i], count }))
      .filter(reason => reason.count > 0)
      .sort((a, b) => b.count - a.count);
    slides.push({
      id: 'reasons',
      title: 'So begründest du die Lieferantenauswahl',
      headline: reasons[0].name,
      list: list(reasons, formatNumber),
    });
  }
  if (activity.insy_order_count > 0) {
    slides.push({
      id: 'insy',
      title: 'An InSy übertragen',
      value: orderValue(activity.insy_order_count),
    });
  }
  return slides;
}

/** People without any approval count as well, otherwise the average would look too high. */
function ownAndAverage(counts: number[], rankings: WrapRankingsDTO | null): WrapMatrix {
  const average = (i: number) => {
    const total = sum(rankings!.approvals.map(person => person.counts[i]));
    return Math.round((total / rankings!.participant_count) * 10) / 10;
  };
  return {
    columns: rankings ? ['Eigene', 'Ø alle'] : ['Eigene'],
    rows: counts.map((count, i) => ({
      label: APPROVALS[i],
      cells: rankings ? [count, average(i)] : [count],
      me: false,
    })),
  };
}

function usageSlides(usage: WrapUsageDTO): Draft[] {
  const slides: Draft[] = [];
  if (usage.most_mailed_order) {
    const { id, label, count } = usage.most_mailed_order;
    slides.push({
      id: 'most-mailed',
      title: 'Dafür hast du am meisten gemailt',
      headline: formatCount(count, 'Mail', 'Mails'),
      lines: [label],
      orderId: id,
    });
  }
  if (usage.search_count > 0) {
    slides.push({
      id: 'searches',
      title: 'So oft hast du Bestellungen gesucht',
      value: { kind: 'count', amount: usage.search_count, one: 'Suche', many: 'Suchen' },
      lines: usage.top_search ? [`Am häufigsten nach „${usage.top_search.name}“.`] : [],
    });
  }
  const hours = Math.round((usage.tool_time_ms ?? 0) / MS_PER_HOUR);
  if (hours > 0) {
    slides.push({
      id: 'tool-time',
      title: 'So lange war BeSy bei dir geöffnet',
      headline: `rund ${formatCount(hours, 'Stunde', 'Stunden')}`,
      lines: usage.request_count
        ? [`Dabei wurden ${formatNumber(usage.request_count)} Anfragen gestellt.`]
        : [],
    });
  }
  if (usage.saved_filter_count > 0) {
    slides.push({
      id: 'saved-filters',
      title: 'Für die Übersicht gespeichert',
      value: { kind: 'count', amount: usage.saved_filter_count, one: 'Filter', many: 'Filter' },
    });
  }
  return slides;
}

function previousSlide(wrap: WrapResponseDTO): Draft[] {
  if (!wrap.previous) return [];
  const before = wrap.previous.own.order_count;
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
        'Alle Zahlen findest du auch in den Bestellungen.',
      ],
      shareable: false,
    },
    ...peopleSlide('rank-orders', 'Meiste Bestellungen', rankings.orders, formatOrders),
    ...peopleSlide('rank-quantity', 'Meiste Artikel', rankings.quantity, formatPieces),
    ...peopleSlide('rank-volume', 'Höchstes Volumen in Euro', rankings.volume, formatEuro),
    ...peopleSlide('rank-savings', 'Am meisten gespart', rankings.savings, formatEuro),
    ...peopleSlide('rank-speed', 'Schnellster Versand im Schnitt', rankings.speed, formatDays),
    ...pairSlide(rankings.pairs),
    ...peopleSlide(
      'rank-status',
      'Meiste Statusänderungen pro Bestellung',
      rankings.status_changes,
      formatChanges
    ),
    ...peopleSlide('rank-insy', 'Meiste Exporte zu InSy', rankings.insy, formatOrders),
    ...statusMatrixSlide(rankings),
    ...matrixSlide('rank-approvals', 'Meiste Freigaben', rankings.approvals, APPROVALS),
    ...matrixSlide(
      'rank-reasons',
      'Meiste Begründungen der Lieferantenauswahl',
      rankings.reasons,
      SHORT_REASONS
    ),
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
      slides.push({ id, title, ranking: rank(ranked) });
    }
  }
  return slides;
}

function peopleSlide(
  id: string,
  title: string,
  people: WrapRankedPersonDTO[],
  format: (value: number) => string
): Draft[] {
  if (people.length === 0) return [];
  const me = people.find(person => person.me);
  return [
    {
      id,
      title,
      lines: me ? [`Du bist auf Platz ${me.place} von ${people.length}.`] : [],
      myPlace: me?.place,
      ranking: people.map(({ place, name, value, me }) => ({
        place,
        name,
        value: format(value),
        me,
      })),
    },
  ];
}

function pairSlide(pairs: WrapRankedPersonDTO[]): Draft[] {
  return peopleSlide('rank-pairs', 'Wer für wen am meisten bestellt', pairs, formatOrders).map(
    slide => ({
      ...slide,
      lines: slide.myPlace
        ? [`Du bist auf Platz ${slide.myPlace} von ${pairs.length} Paaren.`]
        : [],
    })
  );
}

function matrixSlide(
  id: string,
  title: string,
  people: WrapPersonCountsDTO[],
  columns: string[]
): Draft[] {
  if (people.length === 0) return [];
  const me = people.find(person => person.me);
  const myPlace = me
    ? people.filter(person => sum(person.counts) > sum(me.counts)).length + 1
    : undefined;
  return [
    {
      id,
      title,
      lines: myPlace ? [`Du bist auf Platz ${myPlace} von ${people.length}.`] : [],
      myPlace,
      matrix: {
        columns,
        rows: people.map(({ name, counts, me }) => ({ label: name, cells: counts, me })),
      },
    },
  ];
}

/** No place here, having many orders in a status is not an achievement. */
function statusMatrixSlide({ statuses }: WrapRankingsDTO): Draft[] {
  if (statuses.length === 0) return [];
  const used = STATUSES.map((_, i) => i).filter(i => statuses.some(p => p.counts[i] > 0));
  const average = (i: number) =>
    Math.round((sum(statuses.map(p => p.counts[i])) / statuses.length) * 10) / 10;
  return [
    {
      id: 'rank-statuses',
      title: 'Wie es gerade um alle Bestellungen steht',
      matrix: {
        columns: used.map(i => SHORT_STATUSES[i]),
        rows: [
          ...statuses.map(({ name, counts, me }) => ({
            label: name,
            cells: used.map(i => counts[i]),
            me,
          })),
          { label: 'Ø alle', cells: used.map(average), me: false },
        ],
      },
    },
  ];
}

/** Equal counts share a place, like in the rankings of the backend. */
function rank(ranked: WrapRankedDTO[]): WrapRankingRow[] {
  return ranked.map(({ name, count }) => ({
    place: ranked.findIndex(other => other.count === count) + 1,
    name,
    value: formatOrders(count),
    me: false,
  }));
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

function formatChanges(count: number): string {
  return `${formatDecimal(count)} ${count === 1 ? 'Änderung' : 'Änderungen'}`;
}

function formatDecimal(amount: number): string {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(amount);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function formatPieces(count: number): string {
  return formatCount(count, 'Stück', 'Stück');
}

function formatEuro(amount: number): string {
  return formatMoney(amount, 'EUR');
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
