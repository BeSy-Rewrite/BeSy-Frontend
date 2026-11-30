import { brightnessAt, MusicNote, notesAt, STEP_SECONDS } from './wrap-music-composition';
import { WrapMusicSynth } from './wrap-music-synth';

const RATE = 22_050;

describe('WrapMusicSynth', () => {
  let context: OfflineAudioContext;
  let output: GainNode;
  let synth: WrapMusicSynth;

  function setUp(seconds: number): void {
    context = new OfflineAudioContext(1, seconds * RATE, RATE);
    output = context.createGain();
    output.connect(context.destination);
    synth = new WrapMusicSynth(context, output);
  }

  /** The loudest sample between two points in time. */
  function peak(buffer: AudioBuffer, from = 0, to = buffer.duration): number {
    const samples = buffer.getChannelData(0).subarray(from * RATE, to * RATE);
    return samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
  }

  const note: MusicNote = { voice: 'lead', pitch: 69, steps: 2, velocity: 1 };

  const voices: MusicNote[] = [
    { voice: 'pad', pitch: 60, steps: 16, velocity: 1 },
    { voice: 'keys', pitch: 64, steps: 2, velocity: 1 },
    { voice: 'bass', pitch: 43, steps: 4, velocity: 1 },
    { voice: 'arp', pitch: 72, steps: 1, velocity: 1 },
    note,
    { voice: 'harmony', pitch: 65, steps: 2, velocity: 1 },
    { voice: 'kick', steps: 1, velocity: 1 },
    { voice: 'snare', steps: 1, velocity: 1 },
    { voice: 'hat', steps: 1, velocity: 1 },
    { voice: 'openHat', steps: 2, velocity: 1 },
    { voice: 'cymbal', steps: 16, velocity: 1 },
  ];

  for (const voice of voices) {
    it(`makes every voice audible (${voice.voice})`, async () => {
      setUp(3);
      synth.play(voice, 0.1);
      const buffer = await context.startRendering();
      expect(peak(buffer, 0, 0.05)).toBe(0);
      expect(peak(buffer)).toBeGreaterThan(0.005);
      expect(peak(buffer)).toBeLessThan(1);
    });

    it(`releases the nodes of every voice (${voice.voice})`, async () => {
      setUp(3);
      const gains = spyOn(context, 'createGain').and.callThrough();
      const sources: jasmine.Spy[] = [
        spyOn(context, 'createOscillator').and.callThrough(),
        spyOn(context, 'createBufferSource').and.callThrough(),
      ];
      const disconnect = spyOn(AudioNode.prototype, 'disconnect').and.callThrough();
      synth.play(voice, 0.1);
      const created = sources.flatMap(source => source.calls.all());
      expect(created.length).toBeGreaterThan(0);
      await context.startRendering();
      await new Promise(resolve => setTimeout(resolve, 20));
      const released = disconnect.calls.all().map(({ object }) => object);
      for (const { returnValue } of gains.calls.all()) expect(released).toContain(returnValue);
      expect(gains.calls.count()).toBe(created.length);
    });
  }

  it('plays louder notes louder', async () => {
    const peaks: number[] = [];
    for (const velocity of [0.2, 0.5, 1]) {
      setUp(1);
      synth.play({ ...note, velocity }, 0);
      peaks.push(peak(await context.startRendering()));
    }
    expect(peaks[0]).toBeLessThan(peaks[1]);
    expect(peaks[1]).toBeLessThan(peaks[2]);
  });

  it('sounds darker with a lower brightness', async () => {
    const peaks: number[] = [];
    for (const brightness of [500, 8000]) {
      setUp(1);
      synth.setBrightness(brightness, 0);
      synth.play({ ...note, pitch: 88 }, 0.5);
      peaks.push(peak(await context.startRendering()));
    }
    expect(peaks[0]).toBeLessThan(peaks[1]);
  });

  it('echoes the melody, but not forever', async () => {
    setUp(8);
    synth.play(note, 0);
    const buffer = await context.startRendering();
    expect(peak(buffer, 0.75, 1.5)).toBeGreaterThan(0.001);
    expect(peak(buffer, 7, 8)).toBeLessThan(0.0001);
  });

  it('sends everything through the output, also the echo', async () => {
    setUp(4);
    const direct = spyOn(AudioNode.prototype, 'connect').and.callThrough();
    for (let step = 0; step * STEP_SECONDS < 2; step++) {
      synth.setBrightness(brightnessAt(step + 64), step * STEP_SECONDS);
      for (const played of notesAt(step + 64)) synth.play(played, step * STEP_SECONDS);
    }
    output.gain.setValueAtTime(0, 1);
    const buffer = await context.startRendering();
    expect(peak(buffer, 0, 1)).toBeGreaterThan(0.01);
    expect(peak(buffer, 1.01)).toBe(0);
    const targets = direct.calls.all().map(({ args }) => args[0] as unknown);
    expect(targets).not.toContain(context.destination);
  });
});
