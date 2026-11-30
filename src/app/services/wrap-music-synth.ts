import { MusicNote, MusicVoice, STEP_SECONDS } from './wrap-music-composition';

interface Instrument {
  wave: OscillatorType;
  level: number;
  attack: number;
  release: number;
  /** Plucked notes fade from the start, the others are held until they are released. */
  plucked?: boolean;
  echoes?: boolean;
}

interface Noise {
  level: number;
  seconds: number;
}

const INSTRUMENTS: Partial<Record<MusicVoice, Instrument>> = {
  pad: { wave: 'sawtooth', level: 0.09, attack: 0.35, release: 0.35 },
  keys: { wave: 'triangle', level: 0.21, attack: 0.008, release: 0.5, plucked: true },
  bass: { wave: 'triangle', level: 0.4, attack: 0.015, release: 0.06 },
  arp: {
    wave: 'triangle',
    level: 0.3,
    attack: 0.006,
    release: 0.4,
    plucked: true,
    echoes: true,
  },
  lead: { wave: 'triangle', level: 0.21, attack: 0.02, release: 0.14, echoes: true },
  harmony: { wave: 'triangle', level: 0.22, attack: 0.02, release: 0.14 },
};

const NOISES: Partial<Record<MusicVoice, Noise>> = {
  snare: { level: 0.6, seconds: 0.16 },
  hat: { level: 0.24, seconds: 0.05 },
  openHat: { level: 0.18, seconds: 0.2 },
  cymbal: { level: 0.14, seconds: 1.6 },
};

/** Waves with many overtones would stick out. */
const WAVE_LEVELS: Partial<Record<OscillatorType, number>> = { square: 0.7 };

/** An exponential ramp cannot reach zero, this is inaudible. */
const SILENCE = 0.0005;

/** Takes back what the compressor adds on its own. */
const TRIM = 0.81;

const ECHO_STEPS = 3;
const ECHO_LEVEL = 0.3;
const ECHO_FEEDBACK = 0.35;

/** Turns notes into sound. Everything goes through the output, so turning it down also silences the echo. */
export class WrapMusicSynth {
  private readonly mix: AudioNode;
  private readonly filter: BiquadFilterNode;
  private readonly warmth: AudioNode;
  private readonly snareBand: AudioNode;
  private readonly hatBand: AudioNode;
  private readonly echo: AudioNode;
  private readonly noise: AudioBuffer;

  constructor(
    private readonly context: BaseAudioContext,
    output: AudioNode
  ) {
    this.mix = this.createCompressor(output);
    this.filter = this.createFilter('lowpass', 4000, this.mix);
    this.warmth = this.createFilter('lowpass', 1100, this.filter);
    this.snareBand = this.createFilter('bandpass', 1900, this.mix);
    this.hatBand = this.createFilter('highpass', 7000, this.mix);
    this.echo = this.createEcho();
    this.noise = this.createNoise();
  }

  play(note: MusicNote, time: number): void {
    const instrument = INSTRUMENTS[note.voice];
    const noise = NOISES[note.voice];
    if (instrument) this.playTone(note, instrument, time);
    else if (noise) this.playNoise(note, noise, time);
    else this.playKick(note, time);
  }

  setBrightness(frequency: number, time: number): void {
    this.filter.frequency.setTargetAtTime(frequency, time, 0.15);
  }

  private playTone(note: MusicNote, instrument: Instrument, time: number): void {
    const { attack, release, plucked, echoes } = instrument;
    const oscillator = this.context.createOscillator();
    oscillator.type = note.wave ?? instrument.wave;
    oscillator.frequency.value = 440 * 2 ** (((note.pitch ?? 69) - 69) / 12);
    const gain = this.envelope(oscillator, note.voice === 'pad' ? this.warmth : this.filter);
    if (echoes) gain.connect(this.echo);

    const level = instrument.level * note.velocity * (WAVE_LEVELS[oscillator.type] ?? 1);
    const released = time + Math.max(note.steps * STEP_SECONDS, attack);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + attack);
    if (plucked) {
      gain.gain.exponentialRampToValueAtTime(SILENCE, released + release);
    } else {
      gain.gain.setValueAtTime(level, released);
      gain.gain.linearRampToValueAtTime(0, released + release);
    }
    oscillator.start(time);
    oscillator.stop(released + release);
  }

  private playNoise(note: MusicNote, { level, seconds }: Noise, time: number): void {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const gain = this.envelope(source, note.voice === 'snare' ? this.snareBand : this.hatBand);
    gain.gain.setValueAtTime(level * note.velocity, time);
    gain.gain.exponentialRampToValueAtTime(SILENCE, time + seconds);
    // a different part of the noise each time, otherwise the hats sound like a machine
    source.start(time, time % this.noise.duration);
    source.stop(time + seconds);
  }

  private playKick({ velocity }: MusicNote, time: number): void {
    const oscillator = this.context.createOscillator();
    const gain = this.envelope(oscillator, this.mix);
    oscillator.frequency.setValueAtTime(120, time);
    oscillator.frequency.exponentialRampToValueAtTime(40, time + 0.15);
    gain.gain.setValueAtTime(0.6 * velocity, time);
    gain.gain.linearRampToValueAtTime(0, time + 0.25);
    oscillator.start(time);
    oscillator.stop(time + 0.25);
  }

  private envelope(source: AudioScheduledSourceNode, target: AudioNode): GainNode {
    const gain = this.context.createGain();
    source.connect(gain).connect(target);
    source.onended = () => gain.disconnect();
    return gain;
  }

  private createCompressor(target: AudioNode): AudioNode {
    const compressor = this.context.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;
    const trim = this.context.createGain();
    trim.gain.value = TRIM;
    compressor.connect(trim).connect(target);
    return compressor;
  }

  private createFilter(type: BiquadFilterType, frequency: number, target: AudioNode) {
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.connect(target);
    return filter;
  }

  private createEcho(): AudioNode {
    const send = this.context.createGain();
    const delay = this.context.createDelay();
    const feedback = this.context.createGain();
    send.gain.value = ECHO_LEVEL;
    delay.delayTime.value = ECHO_STEPS * STEP_SECONDS;
    feedback.gain.value = ECHO_FEEDBACK;
    const damping = this.createFilter('lowpass', 2200, this.mix);
    send.connect(delay).connect(damping).connect(feedback).connect(delay);
    return send;
  }

  private createNoise(): AudioBuffer {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, sampleRate, sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
    return buffer;
  }
}
