import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { wrapFixture } from '../../components/wrap/wrap-test-data';
import { WrapWrapperService } from '../../services/wrapper-services/wrap-wrapper.service';
import { WrapPageComponent } from './wrap-page.component';

describe('WrapPageComponent', () => {
  let wraps: jasmine.SpyObj<WrapWrapperService>;
  let fixture: ComponentFixture<WrapPageComponent>;

  beforeEach(() => {
    wraps = jasmine.createSpyObj('WrapWrapperService', [
      'getYears',
      'getWrap',
      'hasSeen',
      'markSeen',
    ]);
    wraps.getYears.and.returnValue(of([2025, 2024]));
    wraps.getWrap.and.returnValue(of(wrapFixture()));
    wraps.hasSeen.and.returnValue(of(true));
    wraps.markSeen.and.returnValue(of(undefined));
    TestBed.configureTestingModule({
      imports: [WrapPageComponent],
      providers: [provideRouter([]), { provide: WrapWrapperService, useValue: wraps }],
    });
  });

  function open(): HTMLElement {
    fixture = TestBed.createComponent(WrapPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  afterEach(() => fixture.destroy());

  it('starts the presentation by itself on the first visit and remembers that', () => {
    wraps.hasSeen.and.returnValue(of(false));
    expect(open().querySelector('app-wrap-story')).not.toBeNull();
    expect(wraps.markSeen).toHaveBeenCalledOnceWith(2025);
  });

  it('shows the overview directly on later visits', () => {
    expect(open().querySelector('app-wrap-story')).toBeNull();
    expect(wraps.markSeen).not.toHaveBeenCalled();
  });

  it('can replay the presentation', () => {
    const element = open();
    (element.querySelector('[data-testid="wrap-play"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('app-wrap-story')).not.toBeNull();
  });

  it('offers sharing for every statistic of the overview', () => {
    const element = open();
    const cards = element.querySelectorAll('app-wrap-slide').length;
    expect(cards).toBeGreaterThan(20);
    expect(element.querySelectorAll('button[aria-label="Als Bild teilen"]').length).toBe(cards);
  });

  it('links orders to the order page', () => {
    const links = Array.from(open().querySelectorAll('app-wrap-slide a')).map(a =>
      a.getAttribute('href')
    );
    expect(links).toContain('/orders/2');
    expect(links.every(href => /^\/orders\/\d+$/.test(href ?? ''))).toBeTrue();
  });

  it('explains the empty state to users without orders', () => {
    wraps.getYears.and.returnValue(of([]));
    const element = open();
    expect(element.textContent).toContain('Noch keine Bestellungen');
    expect(wraps.getWrap).not.toHaveBeenCalled();
  });

  it('reports a failed request and can retry it', () => {
    wraps.getWrap.and.returnValue(throwError(() => new Error('500')));
    const element = open();
    expect(element.textContent).toContain('konnte nicht geladen werden');
    wraps.getWrap.and.returnValue(of(wrapFixture()));
    (element.querySelector('[data-testid="wrap-retry"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelectorAll('app-wrap-slide').length).toBeGreaterThan(20);
  });
});
