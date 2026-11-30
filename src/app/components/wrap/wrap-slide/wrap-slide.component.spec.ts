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

  it('shows the place', () => {
    expect(show('rank-orders').querySelector('strong')!.textContent).toBe('3');
  });
});
