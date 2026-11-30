import { formatWrapValue } from './wrap-format';
import { buildWrapSlides, WrapSlide } from './wrap-slides';
import {
  activityFixture,
  hours,
  previousFixture,
  rankingsFixture,
  week,
  wrapFixture,
} from './wrap-test-data';

const ids = (slides: WrapSlide[]) => slides.map(s => s.id);
const find = (slides: WrapSlide[], id: string) => slides.find(s => s.id === id)!;
const value = (slide: WrapSlide) => formatWrapValue(slide.value!);

describe('buildWrapSlides', () => {
  it('shows more than ten slides and all own statistics before the rankings', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(slides.length).toBeGreaterThan(20);
    const sections = slides.map(s => s.section);
    expect(sections.indexOf('ranking')).toBeGreaterThan(10);
    expect(sections.slice(sections.indexOf('ranking'))).not.toContain('own');
  });

  it('gives every slide a unique id', () => {
    const all = ids(buildWrapSlides(wrapFixture()));
    expect(new Set(all).size).toBe(all.length);
  });

  it('returns no slides without orders', () => {
    expect(buildWrapSlides(wrapFixture({ order_count: 0 }))).toEqual([]);
  });

  it('leaves out every slide that has no data', () => {
    const slides = buildWrapSlides(
      wrapFixture(
        {
          item_quantity: 0,
          position_count: 0,
          placed_count: 0,
          orders_per_hour: hours({}),
          volume: [],
          first_order: null,
          top_suppliers: [],
          supplier_count: 0,
          new_suppliers: [],
          top_cost_centers: [],
          top_items: [],
          biggest_order: null,
          fastest_order: null,
          slowest_order: null,
          average_days: null,
          quotation_count: 0,
          savings: 0,
          document_count: 0,
          mail_count: 0,
        },
        {
          previous: null,
          rankings: null,
          open: { average_days: null, longest_order: null, open_count: 0, oldest_order: null },
          usage: {
            most_mailed_order: null,
            search_count: 0,
            top_search: null,
            tool_time_ms: null,
            request_count: null,
            saved_filter_count: 0,
          },
          activity: {
            orders_per_weekday_hour: week({}),
            status_change_count: 0,
            most_changed_orders: [],
            approvals: [0, 0, 0, 0, 0, 0],
            reasons: [0, 0, 0, 0, 0, 0],
            insy_order_count: 0,
            statuses: [0, 0, 0, 0, 0, 0, 0, 0, 0],
            recipients: [],
          },
        }
      )
    );
    expect(ids(slides)).toEqual(['intro', 'orders', 'months', 'weekdays', 'outro']);
  });

  it('never adds up different currencies', () => {
    const volume = find(buildWrapSlides(wrapFixture()), 'volume');
    expect(value(volume)).toMatch(/^14\.321\s€$/);
    expect(volume.lines.join(' ')).toMatch(/700\s\$/);
  });

  it('names the busiest month and weekday', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(find(slides, 'months').headline).toBe('März');
    expect(
      find(slides, 'months')
        .bars!.filter(b => b.highlight)
        .map(b => b.value)
    ).toEqual([6]);
    expect(find(slides, 'weekdays').headline).toBe('Montag');
  });

  it('shows the favorite time of day', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'hours');
    expect(slide.headline).toBe('10 bis 11 Uhr');
    expect(slide.lines).toEqual(['11 Bestellungen']);
    expect(slide.bars!.length).toBe(24);
    expect(slide.bars!.filter(b => b.highlight).map(b => b.value)).toEqual([11]);
    // a label for every hour would not be readable
    expect(slide.bars!.map(b => b.label).filter(Boolean)).toEqual(['0', '6', '12', '18']);
  });

  it('wraps the last hour of the day around midnight', () => {
    const slides = buildWrapSlides(wrapFixture({ orders_per_hour: hours({ 23: 2 }) }));
    expect(find(slides, 'hours').headline).toBe('23 bis 0 Uhr');
  });

  it('leaves the time of day out if no order has one', () => {
    const slides = buildWrapSlides(wrapFixture({ orders_per_hour: hours({}) }));
    expect(ids(slides)).not.toContain('hours');
  });

  it('shows the change against the previous year', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'previous');
    expect(value(slide)).toMatch(/^\+20\s%$/);
  });

  it('says that a running year is compared with the same period', () => {
    const slide = find(buildWrapSlides(wrapFixture({}, { in_progress: true })), 'previous');
    expect(slide.lines.join(' ')).toContain('im selben Zeitraum 2024');
  });

  it('compares every number with the previous year', () => {
    const slides = buildWrapSlides(wrapFixture());
    const compare = (id: string) => find(slides, id).compare?.replace(/\s/g, ' ');
    expect(compare('orders')).toBe('Vorjahr: 20 Bestellungen (+20 %)');
    expect(compare('items')).toBe('Vorjahr: 240 Stück (+100 %)');
    expect(compare('volume')).toBe('Vorjahr: 10.000 € (+43 %)');
    expect(compare('average')).toBe('Vorjahr: 12 Tage (-22 %)');
    expect(compare('open-average')).toBe('Vorjahr: 17 Tage (+100 %)');
    expect(compare('searches')).toBe('Vorjahr: 21 Suchen (+100 %)');
    expect(compare('insy')).toBe('Vorjahr: 3 Bestellungen (+100 %)');
  });

  it('compares headlines without a percentage', () => {
    expect(find(buildWrapSlides(wrapFixture()), 'months').compare).toBe('Vorjahr: März');
  });

  it('says that a running year is compared with the same days', () => {
    const slides = buildWrapSlides(wrapFixture({}, { in_progress: true }));
    expect(find(slides, 'orders').compare).toContain('Vorjahr bis heute: 20');
  });

  it('shows no percentage across currencies', () => {
    const previous = previousFixture({ volume: [{ currency: 'USD', amount: 100 }] });
    const slides = buildWrapSlides(wrapFixture({}, { previous }));
    expect(find(slides, 'volume').compare).toMatch(/^Vorjahr: 100\s\$$/);
  });

  it('does not compare with a year without that figure', () => {
    const slides = buildWrapSlides(wrapFixture({}, { previous: previousFixture({ savings: 0 }) }));
    expect(find(slides, 'savings').compare).toBeUndefined();
    expect(
      buildWrapSlides(wrapFixture({}, { previous: null })).every(s => s.compare === undefined)
    ).toBeTrue();
  });

  it('only compares the own statistics', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(slides.filter(s => s.section === 'ranking').every(s => !s.compare)).toBeTrue();
    for (const id of ['intro', 'first', 'open-oldest', 'previous']) {
      expect(find(slides, id).compare).withContext(id).toBeUndefined();
    }
  });

  it('crosses weekday and time of day', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'week-matrix');
    expect(slide.headline).toBe('Mittwoch, 10 bis 11 Uhr');
    expect(slide.lines).toEqual(['7 Bestellungen']);
    expect(slide.matrix!.rows.map(r => r.label)).toEqual([
      'Mo',
      'Di',
      'Mi',
      'Do',
      'Fr',
      'Sa',
      'So',
    ]);
    expect(slide.matrix!.columns[0]).toBe('7');
    expect(slide.matrix!.columns.at(-1)).toBe('18');
    expect(slide.matrix!.rows[2].cells[3]).toBe(7);
    expect(slide.matrix!.rows.every(r => r.cells.length === 12)).toBeTrue();
  });

  it('extends the week matrix for early birds and night owls', () => {
    const activity = activityFixture({ orders_per_weekday_hour: week({ 0: { 5: 1, 22: 1 } }) });
    const { columns } = find(buildWrapSlides(wrapFixture({}, { activity })), 'week-matrix').matrix!;
    expect([columns[0], columns.at(-1)]).toEqual(['5', '22']);
  });

  it('shows the orders with the most status changes', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'status-changes');
    expect(value(slide)).toBe('60 Änderungen');
    expect(slide.lines).toEqual(['Im Schnitt 2,5 pro Bestellung.']);
    expect(slide.list).toEqual([
      { name: 'Serverschrank', value: '9 Änderungen' },
      { name: 'Kabel', value: '4 Änderungen' },
    ]);
  });

  it('compares the own approvals with the average', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'approvals');
    expect(value(slide)).toBe('7 Freigaben');
    expect(slide.matrix!.columns).toEqual(['Eigene', 'Ø alle']);
    // 9 of this kind among 14 people
    expect(slide.matrix!.rows[0]).toEqual({ label: 'RZ/EDV', cells: [4, 0.6], me: false });
    expect(slide.matrix!.rows.length).toBe(6);
  });

  it('shows the own approvals without an average if there is nobody to compare with', () => {
    const slide = find(buildWrapSlides(wrapFixture({}, { rankings: null })), 'approvals');
    expect(slide.matrix!.columns).toEqual(['Eigene']);
    expect(slide.matrix!.rows[0].cells).toEqual([4]);
  });

  it('shows the reasons for choosing a supplier, most frequent first', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'reasons');
    expect(slide.headline).toBe('Günstigstes Angebot');
    expect(slide.list).toEqual([
      { name: 'Günstigstes Angebot', value: '10' },
      { name: 'Wirtschaftlichstes Angebot', value: '5' },
      { name: 'Sonstiger Grund', value: '1' },
    ]);
  });

  it('shows for whom most orders were placed', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'recipients');
    expect(slide.headline).toBe('Prof. Muster');
    expect(slide.list![1]).toEqual({ name: 'Labor Team', value: '3 Bestellungen' });
  });

  it('shows the own place big', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(find(slides, 'rank-orders').myPlace).toBe(3);
    expect(find(slides, 'rank-approvals').myPlace).toBe(2);
    expect(find(slides, 'all-suppliers').myPlace).toBeUndefined();
  });

  it('ranks pairs, status changes and exports', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(find(slides, 'rank-pairs').ranking![0].value).toBe('12 Bestellungen');
    expect(find(slides, 'rank-pairs').lines).toEqual(['Du bist auf Platz 3 von 3 Paaren.']);
    expect(find(slides, 'rank-status').ranking![0].value).toBe('4,5 Änderungen');
    expect(find(slides, 'rank-insy').ranking![0].value).toBe('11 Bestellungen');
  });

  it('crosses people with approvals and reasons', () => {
    const slides = buildWrapSlides(wrapFixture());
    const approvals = find(slides, 'rank-approvals');
    expect(approvals.matrix!.rows.map(r => r.label)).toEqual([
      'Kollege 1',
      'Dana Demo',
      'Kollege 2',
    ]);
    expect(approvals.matrix!.rows[1].me).toBeTrue();
    expect(approvals.matrix!.columns.length).toBe(6);
    expect(approvals.lines).toEqual(['Du bist auf Platz 2 von 3.']);
    expect(find(slides, 'rank-reasons').matrix!.rows[0].cells).toEqual([10, 5, 0, 0, 0, 1]);
  });

  it('only addresses the user where the share image can replace it', () => {
    for (const slide of buildWrapSlides(wrapFixture())) {
      const texts = [
        ...slide.lines.map(line => line.replace(/^Du bist/, '')),
        ...(slide.matrix?.columns ?? []),
        slide.compare ?? '',
      ];
      const addressed = texts.filter(text => /\b(du|dein\w*)\b/i.test(text));
      if (slide.shareable) expect(addressed).withContext(slide.id).toEqual([]);
    }
  });

  it('shows the own orders by current status, most frequent first', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'statuses');
    expect(slide.headline).toBe('Abgeschlossen');
    expect(slide.lines).toEqual(['18 von 24 Bestellungen.']);
    expect(slide.list!.map(row => [row.name.replace(/\s/g, ' '), row.value])).toEqual([
      ['Abgeschlossen', '18'],
      ['Abgesendet', '3'],
      ['In Bearbeitung', '2'],
      ['Genehmigung angefordert', '1'],
    ]);
  });

  it('does not compare the current status with last year', () => {
    expect(find(buildWrapSlides(wrapFixture()), 'statuses').compare).toBeUndefined();
  });

  it('compares the current status of everyone and leaves out unused statuses', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'rank-statuses');
    expect(slide.section).toBe('ranking');
    expect(slide.matrix!.columns).toEqual([
      'Bearbeitung',
      'Angefordert',
      'Genehmigt',
      'Abgesendet',
      'Abgeschl.',
    ]);
    expect(slide.matrix!.rows).toEqual([
      { label: 'Kollege 1', cells: [4, 0, 2, 0, 10], me: false },
      { label: 'Dana Demo', cells: [2, 1, 0, 3, 18], me: true },
      { label: 'Ø alle', cells: [3, 0.5, 1, 1.5, 14], me: false },
    ]);
    // having many orders in a status is not an achievement
    expect(slide.myPlace).toBeUndefined();
  });

  it('gives people with equal totals the same place in a matrix', () => {
    const approvals = [
      { name: 'A', counts: [3, 0, 0, 0, 0, 0], me: false },
      { name: 'B', counts: [0, 3, 0, 0, 0, 0], me: true },
    ];
    const slides = buildWrapSlides(wrapFixture({}, { rankings: rankingsFixture({ approvals }) }));
    expect(find(slides, 'rank-approvals').myPlace).toBe(1);
  });

  it('ranks everyone with their figure and marks the user', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'rank-orders');
    expect(slide.ranking!.map(r => [r.place, r.name, r.value, r.me])).toEqual([
      [1, 'Kollege 1', '80 Bestellungen', false],
      [2, 'Kollege 2', '40 Bestellungen', false],
      [3, 'Dana Demo', '24 Bestellungen', true],
      [3, 'Kollege 4', '24 Bestellungen', false],
      [5, 'Kollege 5', '10 Bestellungen', false],
    ]);
    expect(slide.lines).toEqual(['Du bist auf Platz 3 von 5.']);
  });

  it('formats every ranking in its unit', () => {
    const slides = buildWrapSlides(wrapFixture());
    const first = (id: string) => find(slides, id).ranking![0].value;
    expect(first('rank-quantity')).toBe('900 Stück');
    expect(first('rank-volume')).toMatch(/^90\.000\s€$/);
    expect(first('rank-savings')).toMatch(/^2\.000\s€$/);
    expect(first('rank-speed')).toBe('2,5 Tage');
  });

  it('ranks suppliers, cost centers and articles the same way', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(find(slides, 'all-suppliers').ranking).toEqual([
      { place: 1, name: 'Acme', value: '80 Bestellungen', me: false },
    ]);
  });

  it('gives equal figures the same place', () => {
    const suppliers = [
      { name: 'A', count: 5 },
      { name: 'B', count: 5 },
      { name: 'C', count: 1 },
    ];
    const slides = buildWrapSlides(wrapFixture({}, { rankings: rankingsFixture({ suppliers }) }));
    expect(find(slides, 'all-suppliers').ranking!.map(r => r.place)).toEqual([1, 1, 3]);
  });

  it('shows rankings the user does not take part in without a place', () => {
    const rankings = rankingsFixture({
      speed: [{ place: 1, name: 'Kollege', value: 2, me: false }],
      volume: [],
    });
    const slides = buildWrapSlides(wrapFixture({}, { rankings }));
    expect(find(slides, 'rank-speed').lines).toEqual([]);
    expect(ids(slides)).not.toContain('rank-volume');
  });

  it('shows how long orders were open', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(value(find(slides, 'open-average'))).toBe('34 Tage');
    expect(find(slides, 'open-longest').headline).toBe('120 Tage');
    expect(find(slides, 'open-longest').orderId).toBe(5);
    expect(find(slides, 'open-oldest').headline).toBe('88 Tage');
    expect(find(slides, 'open-oldest').lines).toEqual([
      'Offen sind noch 4 Bestellungen.',
      'Laserdrucker',
    ]);
  });

  it('shows what the preferences and the search log know', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(find(slides, 'most-mailed').headline).toBe('5 Mails');
    expect(find(slides, 'most-mailed').lines).toEqual(['Monitore']);
    expect(value(find(slides, 'searches'))).toBe('42 Suchen');
    expect(find(slides, 'searches').lines).toEqual(['Am häufigsten nach „monitor“.']);
    expect(find(slides, 'tool-time').headline).toBe('rund 42 Stunden');
    expect(value(find(slides, 'saved-filters'))).toBe('3 Filter');
  });

  it('rounds long durations to whole days', () => {
    const wrap = wrapFixture();
    wrap.open.longest_order!.days = 85.7;
    expect(find(buildWrapSlides(wrap), 'open-longest').headline).toBe('86 Tage');
  });

  it('leaves the time out if less than an hour was recorded', () => {
    const wrap = wrapFixture();
    wrap.usage.tool_time_ms = 60_000;
    expect(ids(buildWrapSlides(wrap))).not.toContain('tool-time');
  });

  it('uses the singular for a single order', () => {
    const slides = buildWrapSlides(
      wrapFixture({ order_count: 1, mail_count: 1, draft_count: 0, placed_count: 1 })
    );
    expect(value(find(slides, 'orders'))).toBe('1 Bestellung');
    expect(value(find(slides, 'mails'))).toBe('1 Mail');
  });

  it('does not offer sharing for slides without a statistic', () => {
    const slides = buildWrapSlides(wrapFixture());
    expect(slides.filter(s => !s.shareable).map(s => s.id)).toEqual(['intro', 'rank-intro']);
  });
});
