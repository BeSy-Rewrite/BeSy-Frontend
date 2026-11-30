import { formatWrapValue } from './wrap-format';
import { buildWrapSlides, WrapSlide } from './wrap-slides';
import { rankingsFixture, wrapFixture } from './wrap-test-data';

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
        { previous: null, rankings: null }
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

  it('shows the change against the previous year', () => {
    const slide = find(buildWrapSlides(wrapFixture()), 'previous');
    expect(value(slide)).toMatch(/^\+20\s%$/);
  });

  it('says that a running year is compared with the same period', () => {
    const slide = find(buildWrapSlides(wrapFixture({}, { in_progress: true })), 'previous');
    expect(slide.lines.join(' ')).toContain('im selben Zeitraum 2024');
  });

  it('skips rankings the user has no place in', () => {
    const slides = buildWrapSlides(
      wrapFixture({}, { rankings: rankingsFixture({ speed: null, volume: null }) })
    );
    expect(ids(slides)).toContain('rank-orders');
    expect(ids(slides)).not.toContain('rank-speed');
    expect(ids(slides)).not.toContain('rank-volume');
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
