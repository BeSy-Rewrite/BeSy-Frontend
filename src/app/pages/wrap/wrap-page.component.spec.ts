import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { wrapFixture } from '../../components/wrap/wrap-test-data';
import { AuthenticationService } from '../../services/authentication.service';
import { WrapMusicService } from '../../services/wrap-music.service';
import { WrapShareService } from '../../services/wrap-share.service';
import { WrapWrapperService } from '../../services/wrapper-services/wrap-wrapper.service';
import { WrapPageComponent } from './wrap-page.component';

describe('WrapPageComponent', () => {
  let wraps: jasmine.SpyObj<WrapWrapperService>;
  let fixture: ComponentFixture<WrapPageComponent>;
  let createImage: jasmine.Spy;
  let music: { audible: any; autoplay: jasmine.Spy; stop: jasmine.Spy; toggle: jasmine.Spy };

  beforeEach(() => {
    createImage = jasmine.createSpy('createImage').and.resolveTo(new File([], 'x.png'));
    music = {
      audible: signal(false),
      autoplay: jasmine.createSpy('autoplay'),
      stop: jasmine.createSpy('stop'),
      toggle: jasmine.createSpy('toggle'),
    };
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
      providers: [
        provideRouter([]),
        { provide: WrapWrapperService, useValue: wraps },
        { provide: WrapMusicService, useValue: music },
        {
          provide: WrapShareService,
          useValue: { createImage, canCopy: () => true, canShare: () => true },
        },
        { provide: AuthenticationService, useValue: { getUsername: () => 'Dana Demo' } },
      ],
    });
  });

  function open(play?: string): HTMLElement {
    fixture = TestBed.createComponent(WrapPageComponent);
    fixture.componentRef.setInput('play', play);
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

  it('starts the presentation on every visit that asks for it', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    expect(open('true').querySelector('app-wrap-story')).not.toBeNull();
    expect(wraps.markSeen).not.toHaveBeenCalled();
    // otherwise a reload would start it again
    expect(navigate.calls.mostRecent().args[1]!.queryParams).toEqual({ play: null });
  });

  it('keeps the music that was started together with the presentation', () => {
    open('true');
    expect(music.stop).not.toHaveBeenCalled();
  });

  it('stops the music if there is nothing to present', () => {
    wraps.getYears.and.returnValue(of([]));
    open('true');
    expect(music.stop).toHaveBeenCalled();
  });

  it('stops the music if the wrap cannot be loaded', () => {
    wraps.getWrap.and.returnValue(throwError(() => new Error('500')));
    open('true');
    expect(music.stop).toHaveBeenCalled();
  });

  it('stops the music if the page is left while the wrap is still loading', () => {
    wraps.getWrap.and.returnValue(NEVER);
    open('true');
    fixture.destroy();
    expect(music.stop).toHaveBeenCalled();
  });

  it('opens the share dialog for the statistic', () => {
    const element = open();
    (element.querySelector('button[aria-label="Als Bild teilen"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('app-wrap-share-dialog')).not.toBeNull();
    expect(createImage.calls.mostRecent().args[1]).toBe(2025);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(element.querySelector('app-wrap-share-dialog')).toBeNull();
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
