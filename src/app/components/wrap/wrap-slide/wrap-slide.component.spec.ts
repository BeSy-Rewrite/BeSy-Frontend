import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { buildWrapSlides, WrapSlide } from '../wrap-slides';
import { wrapFixture } from '../wrap-test-data';
import { WrapSlideComponent } from './wrap-slide.component';

describe('WrapSlideComponent', () => {
  let fixture: ComponentFixture<WrapSlideComponent>;

  function show(id: string): HTMLElement {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(WrapSlideComponent);
    fixture.componentRef.setInput('slide', buildWrapSlides(wrapFixture()).find(s => s.id === id)!);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('stays readable on a dark background', () => {
    const element = show('orders');
    element.parentElement!.style.color = 'white';
    expect(getComputedStyle(element.querySelector('h3')!).color).toBe('rgb(13, 29, 56)');
  });

  it('shows the final number without animation', () => {
    expect(show('orders').querySelector('[aria-hidden]')!.textContent).toBe('24 Bestellungen');
  });

  it('uses a smaller font for long words so that they are not torn apart', () => {
    expect(show('quotations').querySelector('.value')!.classList).toContain('long');
  });

  it('keeps the large font for short values', () => {
    expect(show('orders').querySelector('.value')!.classList).not.toContain('long');
  });

  it('links the order', () => {
    expect(show('biggest').querySelector('a')!.getAttribute('href')).toBe('/orders/2');
  });

  it('shows the first three of a ranking big and everyone else small', () => {
    const element = show('rank-orders');
    const names = (selector: string) =>
      Array.from(element.querySelectorAll(`${selector} .name`)).map(n => n.textContent!.trim());
    expect(names('.podium')).toEqual(['Kollege 1', 'Kollege 2', 'Dana Demo']);
    expect(names('.rest')).toEqual(['Kollege 4', 'Kollege 5']);
    const size = (selector: string) =>
      Number.parseFloat(getComputedStyle(element.querySelector(selector)!).fontSize);
    expect(size('.podium .name')).toBeGreaterThan(size('.rest .name') * 1.3);
    expect(element.querySelector('.podium .amount')!.textContent).toContain('80 Bestellungen');
    expect(element.querySelector('.rest .amount')!.textContent).toContain('24 Bestellungen');
  });

  it('shows everyone of a usual ranking without scrolling', () => {
    const slide = buildWrapSlides(wrapFixture()).find(s => s.id === 'rank-orders')!;
    const ranking = Array.from({ length: 30 }, (_, i) => ({
      place: i + 1,
      name: `Person ${i + 1}`,
      value: '1 Bestellung',
      me: false,
    }));
    const element = show('rank-orders');
    fixture.componentRef.setInput('slide', { ...slide, ranking });
    fixture.componentRef.setInput('animated', true);
    element.style.width = '704px';
    fixture.detectChanges();
    const rest = element.querySelector('.rest')!;
    expect(rest.scrollHeight).toBeLessThanOrEqual(rest.clientHeight + 1);
  });

  for (const id of ['weekdays', 'months', 'hours']) {
    it(`draws all bars of ${id} equally wide and on the same baseline`, () => {
      const element = show(id);
      element.style.width = '320px';
      fixture.detectChanges();
      const columns = Array.from(element.querySelectorAll('.column')).map(c =>
        c.getBoundingClientRect()
      );
      const widths = columns.map(c => Math.round(c.width));
      expect(Math.min(...widths)).toBeGreaterThanOrEqual(3);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
      expect(new Set(columns.map(c => Math.round(c.bottom))).size).toBe(1);
    });
  }

  function showSlide(id: string, changes: Partial<WrapSlide>): HTMLElement {
    const element = show(id);
    const slide = buildWrapSlides(wrapFixture()).find(s => s.id === id)!;
    fixture.componentRef.setInput('slide', { ...slide, ...changes });
    fixture.detectChanges();
    return element;
  }

  it('writes the number above each bar, but no zeros', () => {
    const element = show('months');
    const numbers = Array.from(element.querySelectorAll('.bar .number'));
    expect(numbers.map(n => n.textContent!.trim())).toEqual([
      '1',
      '2',
      '6',
      '2',
      '2',
      '1',
      '',
      '3',
      '2',
      '2',
      '2',
      '1',
    ]);
    const bar = element.querySelector('.highlight')!;
    const top = (selector: string) => bar.querySelector(selector)!.getBoundingClientRect();
    expect(top('.number').bottom).toBeLessThanOrEqual(top('.fill').top + 1);
    expect(top('.number').top).toBeGreaterThanOrEqual(top('.column').top - 1);
  });

  it('shows the comparison with the previous year smaller than the value', () => {
    const element = show('orders');
    const compare = element.querySelector('.compare')!;
    expect(compare.textContent).toContain('Vorjahr: 20 Bestellungen');
    const size = (e: Element) => Number.parseFloat(getComputedStyle(e).fontSize);
    expect(size(compare)).toBeLessThan(size(element.querySelector('.value')!) / 2);
  });

  it('shows the own place big in the upper right corner', () => {
    const element = showSlide('rank-orders', { title: 'Ein langer Titel '.repeat(6) });
    element.style.width = '320px';
    fixture.detectChanges();
    const box = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
    expect(element.querySelector('.my-place')!.textContent).toContain('3');
    expect(box('.my-place').top - box('.slip').top).toBeLessThan(40);
    expect(box('.slip').right - box('.my-place').right).toBeLessThan(40);
    expect(box('h3').right).toBeLessThanOrEqual(box('.my-place').left + 1);
  });

  it('shows no place for rankings without people', () => {
    expect(show('all-suppliers').querySelector('.my-place')).toBeNull();
  });

  it('colors the matrix by value', () => {
    const element = show('week-matrix');
    const cells = Array.from(element.querySelectorAll<HTMLElement>('td'));
    expect(cells.length).toBe(7 * 12);
    const background = (text: string) =>
      getComputedStyle(cells.find(c => c.textContent!.trim() === text)!).backgroundColor;
    expect(new Set([background('7'), background('3'), background('2'), background('')]).size).toBe(
      4
    );
    expect(cells.filter(c => c.textContent!.trim() === '0').length).toBe(0);
  });

  it('marks the own row of a matrix', () => {
    const row = show('rank-approvals').querySelector('tr.me')!;
    expect(row.querySelector('th')!.textContent!.trim()).toBe('Dana Demo');
  });

  function animate(element: HTMLElement): void {
    fixture.componentRef.setInput('animated', true);
    element.style.width = '704px';
    fixture.detectChanges();
  }

  it('shows the numbers only after their bars have grown', () => {
    const element = show('months');
    animate(element);
    const seconds = (e: Element, property: 'animationDelay' | 'animationDuration') =>
      Number.parseFloat(getComputedStyle(e)[property]);
    const bars = Array.from(element.querySelectorAll('.bar'));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const bar of bars) {
      const fill = bar.querySelector('.fill')!;
      const grown = seconds(fill, 'animationDelay') + seconds(fill, 'animationDuration');
      expect(seconds(bar.querySelector('.number')!, 'animationDelay')).toBeCloseTo(grown, 2);
    }
  });

  for (const id of ['rank-orders', 'rank-approvals']) {
    it(`keeps the place clear of everything below it in ${id}`, () => {
      const element = show(id);
      const place = element.querySelector('.my-place')!.getBoundingClientRect();
      const content = element.querySelector('.podium, .matrix')!.getBoundingClientRect();
      expect(content.top).toBeGreaterThanOrEqual(place.bottom - 2);
    });
  }

  for (const id of ['rank-orders', 'rank-approvals', 'reasons']) {
    it(`fits ${id} into a low screen instead of being cut off`, () => {
      const many = Array.from({ length: 40 }, (_, i) => i);
      const changes: Partial<WrapSlide> = {
        'rank-orders': {
          ranking: many.map(i => ({ place: i, name: `Person ${i}`, value: '1', me: false })),
        },
        'rank-approvals': {
          matrix: {
            columns: ['a', 'b'],
            rows: many.map(i => ({ label: `Person ${i}`, cells: [1, 2], me: false })),
          },
        },
        reasons: { list: many.map(i => ({ name: `Grund ${i}`, value: '1' })) },
      }[id]!;
      const element = showSlide(id, changes);
      element.style.maxHeight = '500px';
      animate(element);
      const slip = element.querySelector('.slip')!.getBoundingClientRect();
      const scroller = element.querySelector('.rest, .matrix, dl')!;
      expect(slip.height).toBeLessThanOrEqual(501);
      expect(scroller.getBoundingClientRect().bottom).toBeLessThanOrEqual(slip.bottom);
      expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
    });
  }

  it('keeps a wide matrix inside the slip on a phone', () => {
    const element = showSlide('week-matrix', {
      matrix: {
        columns: Array.from({ length: 24 }, (_, i) => String(i)),
        rows: [{ label: 'Mo', cells: Array(24).fill(12), me: false }],
      },
    });
    element.style.width = '300px';
    fixture.detectChanges();
    const box = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
    expect(box('table').right).toBeLessThanOrEqual(box('.slip').right);
  });

  it('marks the own row', () => {
    expect(show('rank-orders').querySelector('.me .name')!.textContent!.trim()).toBe('Dana Demo');
  });
});
