import { signal } from '@angular/core';
import {
  ComponentFixture,
  discardPeriodicTasks,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthenticationService } from '../../../services/authentication.service';
import { WrapMusicService } from '../../../services/wrap-music.service';
import { WrapShareService } from '../../../services/wrap-share.service';
import { buildWrapSlides } from '../wrap-slides';
import { wrapFixture } from '../wrap-test-data';
import { slideDuration, WrapStoryComponent } from './wrap-story.component';

describe('WrapStoryComponent', () => {
  const slides = buildWrapSlides(wrapFixture()).slice(0, 3);
  let fixture: ComponentFixture<WrapStoryComponent>;
  let story: WrapStoryComponent;
  let closed: number;
  let music: { audible: any; autoplay: jasmine.Spy; toggle: jasmine.Spy; stop: jasmine.Spy };
  let share: jasmine.Spy;

  beforeEach(() => {
    closed = 0;
    music = {
      audible: signal(false),
      autoplay: jasmine.createSpy('autoplay'),
      toggle: jasmine.createSpy('toggle'),
      stop: jasmine.createSpy('stop'),
    };
    share = jasmine.createSpy('share').and.resolveTo('shared');
    TestBed.configureTestingModule({
      imports: [WrapStoryComponent],
      providers: [
        provideRouter([]),
        { provide: WrapMusicService, useValue: music },
        { provide: WrapShareService, useValue: { share } },
        { provide: AuthenticationService, useValue: { getUsername: () => 'Dana Demo' } },
      ],
    });
  });

  function open() {
    fixture = TestBed.createComponent(WrapStoryComponent);
    story = fixture.componentInstance;
    fixture.componentRef.setInput('slides', slides);
    fixture.componentRef.setInput('year', 2025);
    story.closed.subscribe(() => closed++);
    fixture.detectChanges();
  }

  const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }));
  const button = (label: string): HTMLButtonElement =>
    fixture.nativeElement.querySelector(`button[aria-label="${label}"]`);

  it('advances by itself and stays on the last slide', fakeAsync(() => {
    open();
    expect(story.index()).toBe(0);
    tick(slideDuration(slides[0]) + 200);
    expect(story.index()).toBe(1);
    tick(slideDuration(slides[0]) * 5);
    expect(story.index()).toBe(2);
    expect(closed).toBe(0);
    discardPeriodicTasks();
  }));

  it('leaves more time to read a ranking', () => {
    const all = buildWrapSlides(wrapFixture());
    const ranking = all.find(s => s.id === 'rank-orders')!;
    expect(slideDuration(ranking)).toBeGreaterThan(slideDuration(all[0]));
  });

  it('does not advance while paused', fakeAsync(() => {
    open();
    press(' ');
    tick(slideDuration(slides[0]) * 2);
    expect(story.index()).toBe(0);
    press(' ');
    tick(slideDuration(slides[0]) + 200);
    expect(story.index()).toBe(1);
    discardPeriodicTasks();
  }));

  it('can be controlled with the arrow keys and closed with escape', fakeAsync(() => {
    open();
    press('ArrowRight');
    expect(story.index()).toBe(1);
    press('ArrowLeft');
    press('ArrowLeft');
    expect(story.index()).toBe(0);
    press('Escape');
    expect(closed).toBe(1);
    discardPeriodicTasks();
  }));

  it('leaves the space key to a focused button', fakeAsync(() => {
    open();
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    button('Musik einschalten').dispatchEvent(event);
    expect(event.defaultPrevented).toBeFalse();
    expect(story.paused()).toBeFalse();
    discardPeriodicTasks();
  }));

  it('plays music by default and stops it when it is closed', fakeAsync(() => {
    open();
    expect(music.autoplay).toHaveBeenCalledTimes(1);
    fixture.destroy();
    expect(music.stop).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('lets the user switch the music', fakeAsync(() => {
    open();
    button('Musik einschalten').click();
    expect(music.toggle).toHaveBeenCalledTimes(1);
    music.audible.set(true);
    fixture.detectChanges();
    expect(button('Musik ausschalten')).not.toBeNull();
    discardPeriodicTasks();
  }));

  it('marks every music button, so that a click on it is not taken for the first click', fakeAsync(() => {
    open();
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button')
    );
    const musicButtons = buttons.filter(b =>
      /Musik/.test((b.getAttribute('aria-label') ?? '') + b.textContent)
    );
    expect(musicButtons.length).toBe(2);
    expect(musicButtons.every(b => b.hasAttribute('data-wrap-music'))).toBeTrue();
    discardPeriodicTasks();
  }));

  it('pauses and shares the current slide', fakeAsync(() => {
    open();
    press('ArrowRight');
    fixture.detectChanges();
    button('Als Bild teilen').click();
    tick();
    expect(share).toHaveBeenCalledWith(slides[1], 2025, 'Dana Demo');
    expect(story.paused()).toBeTrue();
    discardPeriodicTasks();
  }));

  it('says inside the presentation that the image was downloaded', fakeAsync(() => {
    share.and.resolveTo('downloaded');
    open();
    press('ArrowRight');
    fixture.detectChanges();
    button('Als Bild teilen').click();
    tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Das Bild wurde heruntergeladen.');
    press('ArrowRight');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Das Bild wurde heruntergeladen.');
    discardPeriodicTasks();
  }));

  it('covers the header bar', fakeAsync(() => {
    open();
    const zIndex = getComputedStyle(fixture.nativeElement.querySelector('.story')).zIndex;
    expect(Number(zIndex)).toBeGreaterThan(10000);
    discardPeriodicTasks();
  }));
});
