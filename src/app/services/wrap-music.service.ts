import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { brightnessAt, notesAt, STEP_SECONDS, STEPS_PER_BAR } from './wrap-music-composition';
import { WrapMusicSynth } from './wrap-music-synth';

const LOOKAHEAD = 0.3;
const VOLUME = 0.16;
/** The filter moves slowly enough for one value per beat. */
const STEPS_PER_BEAT = STEPS_PER_BAR / 4;

export const WRAP_MUSIC_STORAGE_KEY = 'besy-wrap-music';

/** Any of these may lift the autoplay block of the browser. */
const GESTURES = ['click', 'keydown'] as const;

/**
 * Background music for the presentation. It is synthesized in the browser, so there is no audio file to load
 * and nothing to license. It plays by default. Browsers block audio until the user interacts with the page, in
 * that case it starts with the first interaction.
 */
@Injectable({ providedIn: 'root' })
export class WrapMusicService {
  private readonly document = inject(DOCUMENT);

  private readonly audibleState = signal(false);
  readonly audible = this.audibleState.asReadonly();

  private enabled = this.readEnabled();
  private context?: AudioContext;
  private master?: GainNode;
  private synth?: WrapMusicSynth;
  private timer?: ReturnType<typeof setInterval>;
  private nextStep = 0;
  private nextTime = 0;

  /** Starts the music unless the user switched it off before. */
  autoplay(): void {
    if (this.enabled) this.start();
  }

  toggle(): void {
    const enable = !this.audible();
    this.setEnabled(enable);
    if (enable) this.start();
    else this.stop();
  }

  /** Remembers the choice of the user for the next presentation. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    try {
      localStorage.setItem(WRAP_MUSIC_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
      // without storage the choice only lasts until the next reload
    }
  }

  stop(): void {
    clearInterval(this.timer);
    this.ignoreGestures();
    const { context, master } = this;
    this.context = this.master = this.synth = this.timer = undefined;
    this.audibleState.set(false);
    if (context && master) {
      master.gain.setTargetAtTime(0, context.currentTime, 0.08);
      setTimeout(() => void context.close(), 500);
    }
  }

  private start(): void {
    if (!this.context && !this.createContext()) return;
    this.resume();
    if (!this.audible()) {
      for (const gesture of GESTURES) this.document.addEventListener(gesture, this.onGesture);
    }
  }

  private createContext(): boolean {
    try {
      this.context = new AudioContext();
    } catch {
      return false; // no web audio: the presentation simply stays silent
    }
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(VOLUME, this.context.currentTime, 0.4);
    this.master.connect(this.context.destination);
    this.synth = new WrapMusicSynth(this.context, this.master);
    this.nextStep = 0;
    this.nextTime = this.context.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 100);
    this.schedule();
    return true;
  }

  private resume(): void {
    const { context } = this;
    this.updateAudible();
    context?.resume().then(
      () => this.updateAudible(),
      // rejected if the music is switched off again before the audio has started
      () => undefined
    );
  }

  private updateAudible(): void {
    if (this.context?.state !== 'running') return;
    this.audibleState.set(true);
    this.ignoreGestures();
  }

  private readonly onGesture = (event: Event) => {
    // the music button would switch the music off again right after it was started here
    if ((event.target as Partial<Element>).closest?.('[data-wrap-music]')) return;
    this.resume();
  };

  private ignoreGestures(): void {
    for (const gesture of GESTURES) this.document.removeEventListener(gesture, this.onGesture);
  }

  private readEnabled(): boolean {
    try {
      return localStorage.getItem(WRAP_MUSIC_STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  private schedule(): void {
    const { context } = this;
    if (!context) return;
    // after a throttled background tab, continue from now instead of catching up
    this.nextTime = Math.max(this.nextTime, context.currentTime);
    while (this.nextTime < context.currentTime + LOOKAHEAD) {
      this.playStep(this.nextStep, this.nextTime);
      this.nextStep++;
      this.nextTime += STEP_SECONDS;
    }
  }

  private playStep(step: number, time: number): void {
    if (step % STEPS_PER_BEAT === 0) this.synth?.setBrightness(brightnessAt(step), time);
    for (const note of notesAt(step)) this.synth?.play(note, time);
  }
}
