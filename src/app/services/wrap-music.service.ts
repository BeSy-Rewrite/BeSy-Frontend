import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

const BEAT = 60 / 100;
const LOOKAHEAD = 0.3;
const VOLUME = 0.16;
/** Am, F, C, G as MIDI notes, one bar each. */
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62],
];
const ARPEGGIO = [0, 1, 2, 1, 2, 1, 0, 1];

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
    this.context = this.master = this.timer = undefined;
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
      this.nextTime += BEAT / 2;
    }
  }

  private playStep(step: number, time: number): void {
    const chord = CHORDS[Math.floor(step / 8) % CHORDS.length];
    const position = step % 8;
    if (position === 0) {
      for (const note of chord) this.tone(note, time, BEAT * 4, 'sine', 0.22, 0.4);
      this.tone(chord[0] - 12, time, BEAT * 2, 'triangle', 0.4, 0.02);
    }
    if (position % 4 === 0) this.kick(time);
    this.tone(chord[ARPEGGIO[position]] + 12, time, BEAT * 0.6, 'triangle', 0.18, 0.01);
  }

  private tone(
    note: number,
    time: number,
    duration: number,
    type: OscillatorType,
    level: number,
    attack: number
  ): void {
    const [oscillator, gain] = this.voice();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + attack);
    gain.gain.linearRampToValueAtTime(0, time + duration);
    oscillator.start(time);
    oscillator.stop(time + duration);
  }

  private kick(time: number): void {
    const [oscillator, gain] = this.voice();
    oscillator.frequency.setValueAtTime(120, time);
    oscillator.frequency.exponentialRampToValueAtTime(40, time + 0.15);
    gain.gain.setValueAtTime(0.6, time);
    gain.gain.linearRampToValueAtTime(0, time + 0.25);
    oscillator.start(time);
    oscillator.stop(time + 0.25);
  }

  private voice(): [OscillatorNode, GainNode] {
    const oscillator = this.context!.createOscillator();
    const gain = this.context!.createGain();
    oscillator.connect(gain).connect(this.master!);
    return [oscillator, gain];
  }
}
