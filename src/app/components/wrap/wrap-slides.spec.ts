import { formatWrapValue } from './wrap-format';
import { buildWrapSlides, WrapSlide } from './wrap-slides';
import { hours, rankingsFixture, wrapFixture } from './wrap-test-data';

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
