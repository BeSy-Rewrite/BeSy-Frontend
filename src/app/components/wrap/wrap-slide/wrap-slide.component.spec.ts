import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { buildWrapSlides } from '../wrap-slides';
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

  it('marks the own row', () => {
    expect(show('rank-orders').querySelector('.me .name')!.textContent!.trim()).toBe('Dana Demo');
  });
});
