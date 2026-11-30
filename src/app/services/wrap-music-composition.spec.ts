import {
  BARS_PER_PHRASE,
  brightnessAt,
  MusicNote,
  MusicVoice,
  notesAt,
  SECTIONS,
  SONG_STEPS,
  STEP_SECONDS,
  STEPS_PER_BAR,
} from './wrap-music-composition';

const PHRASE_STEPS = BARS_PER_PHRASE * STEPS_PER_BAR;
const THREE_MINUTES = Math.floor(180 / STEP_SECONDS);
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DRUMS: MusicVoice[] = ['kick', 'snare', 'hat', 'openHat', 'cymbal'];

interface Event extends MusicNote {
  step: number;
}

function events(from: number, to: number, ...voices: MusicVoice[]): Event[] {
  return Array.from({ length: to - from }, (_, index) => from + index).flatMap(step =>
    notesAt(step)
      .filter(note => !voices.length || voices.includes(note.voice))
      .map(note => ({ ...note, step }))
  );
}

/** What is played and when, without the velocities, so that small accents do not count as variety. */
function score(from: number, to: number, ...voices: MusicVoice[]): string {
  return events(from, to, ...voices)
    .map(({ step, voice, pitch, steps }) => `${step - from}:${voice}:${pitch}:${steps}`)
    .sort((a, b) => a.localeCompare(b))
    .join(' ');
}

function phrases(end: number, ...voices: MusicVoice[]): string[] {
  return Array.from({ length: Math.floor(end / PHRASE_STEPS) }, (_, index) =>
    score(index * PHRASE_STEPS, (index + 1) * PHRASE_STEPS, ...voices)
  );
}

/** Scores of two neighbors that are equal although something is played. */
function repetitions(scores: string[]): number[] {
  return scores.flatMap((current, index) => (current === scores[index - 1] ? [index] : []));
}

const sections = SECTIONS.map((section, index) => {
  const bars = SECTIONS.slice(0, index).reduce((sum, { bars }) => sum + bars, 0);
  const start = bars * STEPS_PER_BAR;
  return { ...section, start, end: start + section.bars * STEPS_PER_BAR };
});
const song = events(0, SONG_STEPS);

describe('wrap music composition', () => {
  it('lasts about as long as the presentation before it starts over', () => {
    expect(SONG_STEPS * STEP_SECONDS).toBeGreaterThan(5 * 60);
    expect(SONG_STEPS * STEP_SECONDS).toBeLessThan(7 * 60);
  });

  it('consists of whole phrases', () => {
    for (const { bars } of sections) expect(bars % BARS_PER_PHRASE).toBe(0);
    expect(sections.at(-1)?.end).toBe(SONG_STEPS);
  });

  it('has many different sections', () => {
    expect(new Set(sections.map(({ name }) => name)).size).toBeGreaterThanOrEqual(6);
  });

  it('is deterministic, no matter in which order the steps are asked for', () => {
    const forwards = Array.from({ length: 640 }, (_, step) => notesAt(step));
    const backwards = Array.from({ length: 640 }, (_, index) => notesAt(639 - index)).reverse();
    expect(backwards).toEqual(forwards);
    expect(forwards.flat().length).toBeGreaterThan(0);
  });

  it('never plays the same four bars twice within the first three minutes', () => {
    const scores = phrases(THREE_MINUTES);
    expect(scores.length).toBeGreaterThanOrEqual(18);
    expect(new Set(scores).size).toBe(scores.length);
  });

  it('never repeats a phrase directly, not even after it starts over', () => {
    expect(repetitions(phrases(2 * SONG_STEPS))).toEqual([]);
  });

  it('never leaves the harmony unchanged from one phrase to the next', () => {
    expect(repetitions(phrases(SONG_STEPS, 'pad'))).toEqual([]);
  });

  it('never repeats a melody directly', () => {
    const melodies = phrases(SONG_STEPS, 'lead').filter(Boolean);
    expect(melodies.length).toBeGreaterThan(15);
    expect(repetitions(melodies)).toEqual([]);
  });

  it('never plays the same accompaniment for more than two phrases', () => {
    const accompaniment: MusicVoice[] = ['bass', 'arp', 'keys'];
    const rhythms = Array.from({ length: SONG_STEPS / PHRASE_STEPS }, (_, index) =>
      events(index * PHRASE_STEPS, (index + 1) * PHRASE_STEPS, ...accompaniment, ...DRUMS)
        .map(({ step, voice }) => `${step % PHRASE_STEPS}:${voice}`)
        .join(' ')
    );
    const stuck = rhythms.filter((r, i) => r === rhythms[i - 1] && r === rhythms[i - 2]);
    expect(stuck).toEqual([]);
  });

  for (let index = 1; index < sections.length; index++) {
    const [previous, current] = [sections[index - 1], sections[index]];
    it(`changes harmony, accompaniment and loudness of the voices from ${previous.name} to ${current.name} (${index})`, () => {
      const opening = ({ start }: { start: number }, ...voices: MusicVoice[]) =>
        score(start, start + PHRASE_STEPS, ...voices);
      expect(opening(current, 'pad')).not.toBe(opening(previous, 'pad'));
      expect(opening(current, 'bass', 'arp')).not.toBe(opening(previous, 'bass', 'arp'));
      expect(opening(current, 'keys', ...DRUMS)).not.toBe(opening(previous, 'keys', ...DRUMS));
    });
  }

  for (const { name, key, start, end } of sections) {
    it(`stays in the key of the section (${name} at bar ${start / STEPS_PER_BAR})`, () => {
      const pitched = events(start, end).filter(({ pitch }) => pitch !== undefined);
      expect(pitched.length).toBeGreaterThan(0);
      const foreign = pitched.filter(
        ({ pitch }) => !MAJOR.includes((((pitch! - key) % 12) + 12) % 12)
      );
      expect(foreign).toEqual([]);
    });
  }

  it('changes the key now and then', () => {
    expect(new Set(sections.map(({ key }) => key % 12)).size).toBeGreaterThanOrEqual(3);
  });

  it('keeps velocities, lengths and pitches within bounds', () => {
    expect(song.length).toBeGreaterThan(0);
    for (const { velocity, steps, voice, pitch } of song) {
      expect(velocity).toBeGreaterThan(0);
      expect(velocity).toBeLessThanOrEqual(1);
      expect(Number.isInteger(steps)).toBeTrue();
      expect(steps).toBeGreaterThanOrEqual(1);
      expect(steps).toBeLessThanOrEqual(STEPS_PER_BAR);
      if (DRUMS.includes(voice)) {
        expect(pitch).toBeUndefined();
      } else {
        expect(pitch).toBeGreaterThanOrEqual(33);
        expect(pitch).toBeLessThanOrEqual(90);
      }
    }
  });

  it('never starts too many voices at once', () => {
    const counts = Array.from({ length: SONG_STEPS }, (_, step) => notesAt(step).length);
    expect(Math.max(...counts)).toBeGreaterThan(5);
    expect(Math.max(...counts)).toBeLessThanOrEqual(16);
  });

  for (const voice of ['lead', 'harmony', 'bass'] as const) {
    it(`plays one note at a time (${voice})`, () => {
      const line = song.filter(note => note.voice === voice);
      expect(line.length).toBeGreaterThan(0);
      const overlaps = line.filter(
        (note, index) => index > 0 && line[index - 1].step + line[index - 1].steps > note.step
      );
      expect(overlaps).toEqual([]);
    });
  }

  it('never holds the accompaniment beyond the end of its chord', () => {
    const changes = new Set(song.filter(({ voice }) => voice === 'pad').map(({ step }) => step));
    const overhanging = song.filter(
      ({ voice, step, steps }) =>
        ['pad', 'keys', 'bass', 'arp'].includes(voice) &&
        [...changes].some(change => change > step && change < step + steps)
    );
    expect(changes.size).toBeGreaterThan(0);
    expect(overhanging).toEqual([]);
  });

  it('starts every chord with a pad and lets the melody rest on chord tones', () => {
    for (let step = 0; step < SONG_STEPS; step += STEPS_PER_BAR) {
      const notes = notesAt(step);
      const chord = notes.filter(({ voice }) => voice === 'pad').map(({ pitch }) => pitch! % 12);
      expect(chord.length).toBeGreaterThanOrEqual(3);
      for (const { pitch } of notes.filter(({ voice }) => voice === 'lead')) {
        expect(chord).toContain(pitch! % 12);
      }
    }
  });

  it('never leaps more than an octave and a third within the melody of a section', () => {
    for (const { start, end } of sections) {
      const line = events(start, end, 'lead').map(({ pitch }) => pitch!);
      const leaps = line.slice(1).map((pitch, index) => Math.abs(pitch - line[index]));
      expect(Math.max(0, ...leaps)).toBeLessThanOrEqual(16);
    }
  });

  it('lets the drums come and go', () => {
    const drummed = sections.map(
      ({ start, end }) => events(start, end, 'kick', 'snare').length > 0
    );
    const changes = drummed.filter((drums, index) => index > 0 && drums !== drummed[index - 1]);
    expect(changes.length).toBeGreaterThanOrEqual(4);
  });

  it('leads into the next section with a fill', () => {
    for (const { start, end, name } of sections) {
      const lastBar = end - STEPS_PER_BAR;
      const hits = (from: number) => events(from, from + STEPS_PER_BAR, 'snare').length;
      if (!events(start, lastBar, 'snare').length) continue;
      expect(hits(lastBar))
        .withContext(name)
        .toBeGreaterThan(hits(lastBar - STEPS_PER_BAR));
    }
  });

  it('pauses the melody now and then', () => {
    const bars = Array.from({ length: SONG_STEPS / STEPS_PER_BAR }, (_, bar) =>
      score(bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR, 'lead')
    );
    const silent = bars.filter(bar => !bar).length;
    expect(silent).toBeGreaterThan(bars.length / 10);
    expect(silent).toBeLessThan(bars.length / 2);
  });

  it('varies the melody when it starts over', () => {
    expect(score(0, SONG_STEPS, 'lead')).not.toBe(score(SONG_STEPS, 2 * SONG_STEPS, 'lead'));
  });

  it('opens and closes the filter only gradually within a section', () => {
    const values = Array.from({ length: SONG_STEPS }, (_, step) => brightnessAt(step));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(500);
    expect(Math.max(...values)).toBeLessThanOrEqual(12_000);
    expect(new Set(values.map(Math.round)).size).toBeGreaterThan(20);
    for (const { start, end } of sections) {
      for (let step = start + 1; step < end; step++) {
        const ratio = values[step] / values[step - 1];
        expect(Math.abs(Math.log2(ratio))).toBeLessThan(0.1);
      }
    }
  });
});
