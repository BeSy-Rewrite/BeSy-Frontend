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
import { buildWrapSlides, WrapSlide } from '../wrap-slides';
import { wrapFixture } from '../wrap-test-data';
import { SLIDE_DURATION_MS, WrapStoryComponent } from './wrap-story.component';

describe('WrapStoryComponent', () => {
  const slides = buildWrapSlides(wrapFixture()).slice(0, 3);
  let fixture: ComponentFixture<WrapStoryComponent>;
  let story: WrapStoryComponent;
  let closed: number;
  let music: { audible: any; autoplay: jasmine.Spy; toggle: jasmine.Spy; stop: jasmine.Spy };
  let createImage: jasmine.Spy;

  beforeEach(() => {
    closed = 0;
    music = {
      audible: signal(false),
      autoplay: jasmine.createSpy('autoplay'),
      toggle: jasmine.createSpy('toggle'),
      stop: jasmine.createSpy('stop'),
    };
    createImage = jasmine.createSpy('createImage').and.resolveTo(new File([], 'x.png'));
    TestBed.configureTestingModule({
      imports: [WrapStoryComponent],
      providers: [
        provideRouter([]),
        { provide: WrapMusicService, useValue: music },
        {
          provide: WrapShareService,
          useValue: { createImage, canCopy: () => true, canShare: () => true },
        },
        { provide: AuthenticationService, useValue: { getUsername: () => 'Dana Demo' } },
      ],
    });
  });

  function open(shown: WrapSlide[] = slides) {
    fixture = TestBed.createComponent(WrapStoryComponent);
    story = fixture.componentInstance;
    fixture.componentRef.setInput('slides', shown);
    fixture.componentRef.setInput('year', 2025);
    story.closed.subscribe(() => closed++);
    fixture.detectChanges();
  }

  const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }));
  const button = (label: string): HTMLButtonElement =>
    fixture.nativeElement.querySelector(`button[aria-label="${label}"]`);

  const element = <T extends HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector);
  const segments = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.progress button'));

  it('advances by itself and stays on the last slide', fakeAsync(() => {
    open();
    expect(story.index()).toBe(0);
    tick(SLIDE_DURATION_MS + 200);
    expect(story.index()).toBe(1);
    tick(SLIDE_DURATION_MS * 5);
    expect(story.index()).toBe(2);
    expect(closed).toBe(0);
    discardPeriodicTasks();
  }));

  it('shows every slide for 8 seconds, whatever is on it', fakeAsync(() => {
    expect(SLIDE_DURATION_MS).toBe(8000);
    const all = buildWrapSlides(wrapFixture());
    const pick = (find: (slide: WrapSlide) => unknown) => all.find(slide => find(slide))!;
    open([pick(s => s.value), pick(s => s.bars), pick(s => s.list), pick(s => s.ranking), all[0]]);
    for (let i = 0; i < 4; i++) {
      tick(SLIDE_DURATION_MS - 100);
      expect(story.index()).toBe(i);
      tick(200);
      expect(story.index()).toBe(i + 1);
    }
    discardPeriodicTasks();
  }));

  it('does not advance while paused', fakeAsync(() => {
    open();
    press(' ');
    tick(SLIDE_DURATION_MS * 2);
    expect(story.index()).toBe(0);
    press(' ');
    tick(SLIDE_DURATION_MS + 200);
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

  it('jumps to a slide with a click on its part of the progress bar', fakeAsync(() => {
    open();
    expect(segments().map(segment => segment.getAttribute('aria-label'))).toEqual(
      slides.map((slide, i) => `Folie ${i + 1}: ${slide.title}`)
    );
    tick(SLIDE_DURATION_MS / 2);
    segments()[2].click();
    expect(story.index()).toBe(2);
    expect(story.paused()).toBeFalse();
    segments()[1].click();
    tick(SLIDE_DURATION_MS - 100);
    expect(story.index()).toBe(1);
    tick(200);
    expect(story.index()).toBe(2);
    discardPeriodicTasks();
  }));

  it('starts the current slide again with a click on its part of the progress bar', fakeAsync(() => {
    open();
    tick(SLIDE_DURATION_MS / 2);
    segments()[0].click();
    tick(SLIDE_DURATION_MS - 100);
    expect(story.index()).toBe(0);
    discardPeriodicTasks();
  }));

  it('marks the current part of the progress bar and makes it the only tab stop there', fakeAsync(() => {
    open();
    segments()[1].click();
    fixture.detectChanges();
    expect(segments().map(segment => segment.getAttribute('aria-current'))).toEqual([
      null,
      'step',
      null,
    ]);
    expect(segments().map(segment => segment.tabIndex)).toEqual([-1, 0, -1]);
    expect(element('.progress').closest('[aria-hidden="true"]')).toBeNull();
    discardPeriodicTasks();
  }));

  it('does not take the focus with a click on the progress bar', fakeAsync(() => {
    open();
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    segments()[1].dispatchEvent(event);
    expect(event.defaultPrevented).toBeTrue();
    discardPeriodicTasks();
  }));

  it('focuses the music button first', fakeAsync(() => {
    open();
    tick();
    expect(document.activeElement).toBe(button('Musik einschalten'));
    discardPeriodicTasks();
  }));

  it('can be hit anywhere on the progress bar of a phone with many slides', fakeAsync(() => {
    open(Array.from({ length: 45 }, (_, i) => ({ ...slides[i % 3], id: `slide-${i}` })));
    element('.story').style.width = '390px';
    const hit = (x: number, y: number) => document.elementFromPoint(x, y)?.closest('button');
    expect(segments().length).toBe(45);
    let end: number | undefined;
    for (const segment of segments()) {
      const { top, bottom, left, right, height, width } = segment.getBoundingClientRect();
      expect(height).toBeGreaterThanOrEqual(24);
      expect(width).toBeGreaterThan(7);
      expect(right).toBeLessThanOrEqual(390);
      // no gap between two segments
      if (end !== undefined) expect(left).toBeCloseTo(end, 1);
      end = right;
      for (const y of [top + 1, bottom - 1]) expect(hit((left + right) / 2, y)).toBe(segment);
      const line = segment.querySelector('span')!.getBoundingClientRect();
      expect(line.height).toBe(4);
      expect(line.width).toBeGreaterThan(4);
    }
    discardPeriodicTasks();
  }));

  it('fades into the colors of the next slide', async () => {
    open();
    const root = element('.story');
    const colors = () => {
      const { backgroundColor, color } = getComputedStyle(root);
      return [
        backgroundColor,
        color,
        getComputedStyle(button('Pause')).backgroundColor,
        getComputedStyle(button('Pause')).color,
        getComputedStyle(element('.progress span')).backgroundColor,
        getComputedStyle(element('.progress i')).backgroundColor,
      ];
    };
    const navy = colors();
    // from white on navy to ink on sky, so that every color changes
    press('ArrowRight');
    press('ArrowRight');
    fixture.detectChanges();
    const switched = colors();
    const transitions = root.getAnimations() as CSSTransition[];
    await Promise.all(transitions.map(transition => transition.finished));
    const sky = colors();
    expect(sky.slice(0, 2)).toEqual(['rgb(0, 170, 220)', 'rgb(13, 29, 56)']);
    sky.forEach((color, i) => expect(color).not.toBe(navy[i]));

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      expect(transitions).toEqual([]);
      expect(switched).toEqual(sky);
      return;
    }
    expect(transitions.map(transition => transition.transitionProperty).sort()).toEqual([
      'background-color',
      'color',
    ]);
    for (const transition of transitions) expect(transition.effect!.getTiming().duration).toBe(700);
    switched.forEach((color, i) => expect(color).not.toBe(sky[i]));
  });

  const dialog = () => fixture.nativeElement.querySelector('app-wrap-share-dialog');

  function openDialog(): void {
    open();
    press('ArrowRight');
    fixture.detectChanges();
    button('Als Bild teilen').click();
    tick();
    fixture.detectChanges();
  }

  it('opens the share dialog for the current slide and waits meanwhile', fakeAsync(() => {
    openDialog();
    expect(createImage).toHaveBeenCalledWith(slides[1], 2025, 'Dana Demo');
    tick(SLIDE_DURATION_MS * 2);
    expect(story.index()).toBe(1);
    discardPeriodicTasks();
  }));

  it('leaves the keys to the open share dialog', fakeAsync(() => {
    openDialog();
    press('ArrowRight');
    press(' ');
    expect(story.index()).toBe(1);
    expect(story.paused()).toBeFalse();
    discardPeriodicTasks();
  }));

  it('only closes the share dialog with escape, and the presentation goes on', fakeAsync(() => {
    openDialog();
    press('Escape');
    fixture.detectChanges();
    expect(dialog()).toBeNull();
    expect(closed).toBe(0);
    tick(SLIDE_DURATION_MS + 200);
    expect(story.index()).toBe(2);
    discardPeriodicTasks();
  }));

  it('stays paused after sharing if it was paused before', fakeAsync(() => {
    open();
    press('ArrowRight');
    press(' ');
    fixture.detectChanges();
    button('Als Bild teilen').click();
    fixture.detectChanges();
    press('Escape');
    tick(SLIDE_DURATION_MS * 2);
    expect(story.index()).toBe(1);
    discardPeriodicTasks();
  }));

  it('covers the header bar', fakeAsync(() => {
    open();
    const zIndex = getComputedStyle(fixture.nativeElement.querySelector('.story')).zIndex;
    expect(Number(zIndex)).toBeGreaterThan(10000);
    discardPeriodicTasks();
  }));
});
