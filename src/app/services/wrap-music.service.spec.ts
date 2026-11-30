import { TestBed } from '@angular/core/testing';
import { WRAP_MUSIC_STORAGE_KEY, WrapMusicService } from './wrap-music.service';

describe('WrapMusicService', () => {
  let service: WrapMusicService;
  let state: AudioContextState;
  let resume: jasmine.Spy;

  /** The browser decides whether audio may start, so the tests have to decide it instead. */
  function browserAllowsAudio(allowed: boolean): void {
    state = allowed ? 'running' : 'suspended';
  }

  beforeEach(() => {
    localStorage.clear();
    browserAllowsAudio(true);
    spyOnProperty(AudioContext.prototype, 'state').and.callFake(() => state);
    resume = spyOn(AudioContext.prototype, 'resume').and.callFake(() => Promise.resolve());
    service = TestBed.inject(WrapMusicService);
  });

  afterEach(() => {
    service.stop();
    localStorage.clear();
  });

  const settle = () => new Promise(resolve => setTimeout(resolve));

  it('does not create any audio before it is needed', () => {
    const context = spyOn(globalThis, 'AudioContext').and.callThrough();
    expect(service.audible()).toBeFalse();
    expect(context).not.toHaveBeenCalled();
  });

  it('plays by default', () => {
    service.autoplay();
    expect(service.audible()).toBeTrue();
  });

  it('is not audible while the browser blocks it', () => {
    browserAllowsAudio(false);
    service.autoplay();
    expect(service.audible()).toBeFalse();
  });

  it('starts with the first click if the browser blocked it', async () => {
    browserAllowsAudio(false);
    service.autoplay();
    await settle();
    browserAllowsAudio(true);
    document.body.click();
    await settle();
    expect(service.audible()).toBeTrue();
  });

  it('keeps waiting if the first key press was not enough for the browser', async () => {
    browserAllowsAudio(false);
    service.autoplay();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
    await settle();
    expect(service.audible()).toBeFalse();
    browserAllowsAudio(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settle();
    expect(service.audible()).toBeTrue();
  });

  it('leaves clicks on the music button to the button', async () => {
    browserAllowsAudio(false);
    service.autoplay();
    await settle();
    resume.calls.reset();
    const button = document.createElement('button');
    button.setAttribute('data-wrap-music', '');
    document.body.append(button);
    button.click();
    button.remove();
    expect(resume).not.toHaveBeenCalled();
  });

  it('is switched on by the button if the browser blocked it', async () => {
    browserAllowsAudio(false);
    service.autoplay();
    browserAllowsAudio(true);
    service.toggle();
    await settle();
    expect(service.audible()).toBeTrue();
  });

  it('no longer reacts to clicks after it was stopped', async () => {
    browserAllowsAudio(false);
    service.autoplay();
    service.stop();
    browserAllowsAudio(true);
    document.body.click();
    await settle();
    expect(service.audible()).toBeFalse();
  });

  it('can be switched off and on', () => {
    service.autoplay();
    service.toggle();
    expect(service.audible()).toBeFalse();
    service.toggle();
    expect(service.audible()).toBeTrue();
  });

  it('remembers that the user switched it off', () => {
    service.autoplay();
    service.toggle();
    expect(localStorage.getItem(WRAP_MUSIC_STORAGE_KEY)).toBe('off');
    service.autoplay();
    expect(service.audible()).toBeFalse();
  });

  it('remembers that the user switched it on again', () => {
    service.setEnabled(false);
    service.toggle();
    service.stop();
    service.autoplay();
    expect(service.audible()).toBeTrue();
  });

  it('plays by default again after it was only stopped with the presentation', () => {
    service.autoplay();
    service.stop();
    service.autoplay();
    expect(service.audible()).toBeTrue();
  });

  it('survives blocked storage', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
    spyOn(Storage.prototype, 'setItem').and.throwError('blocked');
    service.autoplay();
    expect(service.audible()).toBeTrue();
    expect(() => service.toggle()).not.toThrow();
  });

  it('keeps playing if it is started twice', () => {
    service.autoplay();
    service.autoplay();
    expect(service.audible()).toBeTrue();
  });

  it('can be switched off before the audio has started', async () => {
    resume.and.rejectWith(new DOMException('closed', 'InvalidStateError'));
    service.autoplay();
    service.toggle();
    await settle();
    expect(service.audible()).toBeFalse();
  });

  it('stays off in browsers without web audio', () => {
    spyOn(globalThis, 'AudioContext').and.throwError('unsupported');
    service.autoplay();
    expect(service.audible()).toBeFalse();
  });
});
