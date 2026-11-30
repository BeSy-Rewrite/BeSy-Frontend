import { TestBed } from '@angular/core/testing';
import { WrapMusicService } from './wrap-music.service';

describe('WrapMusicService', () => {
  let service: WrapMusicService;

  beforeEach(() => (service = TestBed.inject(WrapMusicService)));
  afterEach(() => service.stop());

  it('is silent until it is switched on', () => {
    const context = spyOn(globalThis, 'AudioContext').and.callThrough();
    expect(service.playing()).toBeFalse();
    expect(context).not.toHaveBeenCalled();
  });

  it('can be switched on and off', () => {
    service.toggle();
    expect(service.playing()).toBeTrue();
    service.toggle();
    expect(service.playing()).toBeFalse();
  });

  it('can be switched off before the audio has started', () => {
    const attempt = { catch: jasmine.createSpy('catch') };
    spyOn(AudioContext.prototype, 'resume').and.returnValue(attempt as any);
    service.toggle();
    service.toggle();
    expect(attempt.catch).toHaveBeenCalled();
  });

  it('stays off in browsers without web audio', () => {
    spyOn(globalThis, 'AudioContext').and.throwError('unsupported');
    service.toggle();
    expect(service.playing()).toBeFalse();
  });
});
