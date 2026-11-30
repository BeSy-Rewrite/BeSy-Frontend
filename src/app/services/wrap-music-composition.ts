export const STEPS_PER_BAR = 16;
export const BARS_PER_PHRASE = 4;
export const STEP_SECONDS = 60 / 100 / 4;

export type MusicVoice =
  | 'pad'
  | 'keys'
  | 'bass'
  | 'arp'
  | 'lead'
  | 'harmony'
  | 'kick'
  | 'snare'
  | 'hat'
  | 'openHat'
  | 'cymbal';

export interface MusicNote {
  voice: MusicVoice;
  /** MIDI note, drums have none. */
  pitch?: number;
  steps: number;
  velocity: number;
  wave?: OscillatorType;
}

/** Scale degree of the root, 0 is the tonic. Two of them share a bar. */
type Chord = number | [number, number];

/**
 * One character per step: a digit is a hit, "-" holds it, anything else is a rest. The digit is the velocity for
 * drums and keys, the number of scale steps above the root for the bass ("a" leads to the next root) and above
 * the chord tone in the middle of the register for the melody, and the index of the chord tone for the arpeggio.
 * Patterns longer than a bar run on within the phrase.
 */
type Pattern = string;

type Groove = Partial<Record<'kick' | 'snare' | 'hat' | 'openHat', Pattern>>;

export interface MusicSection {
  name: string;
  bars: number;
  /** MIDI note of the tonic, all keys are major. */
  key: number;
  chords: Chord[];
  sevenths?: boolean;
  /** One pattern per bar, from the second phrase on they are varied. */
  lead: Pattern[];
  wave: OscillatorType;
  harmony?: boolean;
  /** One pattern per phrase each. */
  keys: Pattern[];
  bass: Pattern[];
  arp: Pattern[];
  drums: Groove[];
  crash?: boolean;
  /** Cutoff frequency of the filter at the start and the end. */
  brightness: [number, number];
}

const C = 60;
const D = 62;
const F = 53;

const REST = '................';
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Scale steps of the chord tones above the root. */
const ARPEGGIO = [0, 2, 4, 7, 9, 11];
const FILLS = ['....7...5.5.6789', '....7.5.7.5.7.79', '....7..6..6.7.88', '....7...7.456.78'];

const GROOVES = {
  none: {},
  hats: { hat: '4...5...4...5.3.' },
  light: { kick: '8.......8.6.....', hat: '4.2.5.2.4.2.5.23' },
  verse: { kick: '9.....6.8.......', snare: '....6.......6...', hat: '4.2.5.2.4.2.5.2.' },
  verseBusy: {
    kick: '9..5..6.8.....4.',
    snare: '....6..2....6..2',
    hat: '4232523242325232',
  },
  chorus: {
    kick: '9...8...9...8...',
    snare: '....7.......7...',
    hat: '4.2.4.2.4.2.4.2.',
    openHat: '..4...4...4...4.',
  },
  chorusBusy: {
    kick: '9...8...9...8.5.',
    snare: '....7..2....7.2.',
    hat: '4231423142314231',
    openHat: '..4...4...4...4.',
  },
  halfTime: { kick: '9.........5.....', snare: '........7.......', hat: '4...3...4...3.2.' },
  shuffle: { kick: '8.....5...8.....', snare: '....5.......5..3', hat: '4..24..24..24.24' },
  rimshot: { kick: '7.........6.....', snare: '...3..3...3..3..', hat: '..3...3...3...3.' },
  build: {
    kick: '9...9...9...9...',
    snare: '3...3...4...4...4...4...5...5...4.4.4.5.5.5.5.6.4.4.5.5.55667789',
  },
  buildQuiet: {
    kick: '8.......8.......8.......8.......8...8...8...8...8...8...8.......',
    snare: '........4...............5.......4...4...5...5...4.4.5.5.6.6.6678',
    hat: '..3...3...3...3.',
  },
} satisfies Record<string, Groove>;

/** The song. It develops over several minutes and starts over at the end, with other variations of the melody. */
export const SECTIONS: readonly MusicSection[] = [
  {
    name: 'intro',
    bars: 4,
    key: C,
    chords: [3, 0, 3, 4],
    sevenths: true,
    lead: [REST, '........0---2---', REST, '....0-2-4-------'],
    wave: 'sine',
    keys: [REST],
    bass: ['0---------------'],
    arp: ['0.1.2.3.4.3.2.1.'],
    drums: [GROOVES.none],
    brightness: [1500, 3500],
  },
  {
    name: 'verse',
    bars: 16,
    key: C,
    chords: [0, 5, 3, 4, 0, 2, 3, [1, 4], 5, 2, 3, 0, 3, 5, 1, 4],
    lead: [
      '..0-2-3-4---2---',
      '..4-3-2-4-----..',
      '0---..2-3-2-0---',
      REST,
      '..0-2-3-4---5---',
      '..4-5-4-2-----..',
      '..0-2-4-5-4-2-0-',
      '2-------........',
    ],
    wave: 'triangle',
    keys: [REST, '......5---......', '..4---..5---....', '......5---..4---'],
    bass: ['0-----------0---', '0-----0-----4---', '0-----0-..0---4-', '0---..0-4-----a-'],
    arp: [
      '0...2...1...3...',
      '0.2.1.3.2.1.2.1.',
      '0..1..2..3..2.1.',
      '0.1.2.4.3.2.1.2.0.2.1.3.2.4.3.1.',
    ],
    drums: [GROOVES.hats, GROOVES.light, GROOVES.verse, GROOVES.verse],
    brightness: [3500, 4500],
  },
  {
    name: 'build',
    bars: 4,
    key: C,
    chords: [5, 3, 1, 4],
    lead: ['0---2---', '2---4---', '..0-..2-..4-..2-', REST],
    wave: 'triangle',
    keys: ['5-..5-..5-..5-..'],
    bass: ['0-0-0-0-0-0-0-0-'],
    arp: ['0123012301230123'],
    drums: [GROOVES.build],
    brightness: [1800, 7000],
  },
  {
    name: 'chorus',
    bars: 16,
    key: C,
    chords: [3, 4, 2, 5, 3, 4, 0, 0, 3, 4, 2, 5, 1, 2, 3, 4],
    lead: [
      '4---4-2-5---4---',
      '4---2-4-7-----5-',
      '4---4-2-5---4-2-',
      '4-2-0-----......',
      '4---4-2-5---4---',
      '4---5-7-9-----7-',
      '7---5-4-5---2---',
      '4-----------....',
    ],
    wave: 'triangle',
    keys: ['6--..6--..6-..5-', '6--..6--..6-..5-', '..6-..6-..6-..6-', '6-..6-..6-5-..6-'],
    bass: ['0-..0-0-..0-4-a-', '0-..0-0-7-0-4-a-', '0-7-0-7-0-7-0-a-', '0-..0-..0-0-4-a-'],
    arp: ['..2.3...2.3.4...', '4.3.2.3.4.3.2.1.', REST, '4321432143214321'],
    drums: [GROOVES.chorus, GROOVES.chorus, GROOVES.chorusBusy, GROOVES.chorus],
    crash: true,
    brightness: [6500, 7500],
  },
  {
    name: 'interlude',
    bars: 8,
    key: C,
    chords: [1, 4, 1, 4, 1, 5, 3, [3, 4]],
    sevenths: true,
    lead: [
      REST,
      '0..2..4...2.4...',
      REST,
      '..5..4..2..4..2.',
      '0..2..4...5.4...',
      REST,
      '..7..5..4..5..4.',
      REST,
    ],
    wave: 'square',
    keys: ['4..4..4...4.4...', '4..4..4...4..4..'],
    bass: ['0--0--4---0-7-a-', '0--0--7---4---a-'],
    arp: [REST, '....3..2....4..3'],
    drums: [GROOVES.rimshot, GROOVES.shuffle],
    brightness: [2400, 3600],
  },
  {
    name: 'second verse',
    bars: 16,
    key: C,
    chords: [0, 4, 5, 2, 3, 0, 1, 4, 5, 2, 3, 0, 3, 2, 1, 4],
    sevenths: true,
    lead: [
      '4-----2-0---2---',
      '....0-2-4-2-....',
      '4-----5-4---2---',
      REST,
      '0---2---4-5-4---',
      '..4-..2-0-------',
      '..0-2-4-..2-4-5-',
      '4-----------....',
    ],
    wave: 'triangle',
    keys: [REST, '5---..5-..5---..', '..5-....5-..5---', '5-..5-....5-..4-'],
    bass: ['0-----..4-----a-', '0---2---4---a---', '0--0..0-4--4..a-', '0-2-4---4-2-a---'],
    arp: [
      '3.1.2.1.3.1.2.1.',
      '0.1.2.1.3.1.2.1.0.1.2.1.4.2.3.1.',
      '2..1..3..2..4.3.',
      '0123..3.2101..1.',
    ],
    drums: [GROOVES.light, GROOVES.verse, GROOVES.verseBusy, GROOVES.shuffle],
    brightness: [3200, 4800],
  },
  {
    name: 'second build',
    bars: 4,
    key: C,
    chords: [3, 4, 5, [3, 4]],
    lead: ['4-2-0---', '4-2-0---..2-4---', '7-----5-4---....', REST],
    wave: 'sine',
    keys: ['5---....5---....'],
    bass: ['0---0---0---0---0---0---0---0---0-0-0-0-0-0-0-0-0-0-0-0-0-......'],
    arp: ['0.1.2.3.0.1.2.3.'],
    drums: [GROOVES.buildQuiet],
    brightness: [1600, 7000],
  },
  {
    name: 'second chorus',
    bars: 16,
    key: C,
    chords: [5, 3, 0, 4, 5, 3, 1, 4, 3, 4, 2, 5, 3, 4, 0, [1, 0]],
    lead: [
      '4---4-2-5---4---',
      '..4-4-5-7-----5-',
      '4---2-4-5---4-2-',
      '..2-4-2-0---....',
      '4---4-2-5---7---',
      '..7-5-4-5-----4-',
      '7---5-4-5-4-2---',
      '4-----------....',
    ],
    wave: 'triangle',
    keys: ['6-..6-..6-..6-5-', '..6-..6-..6---..', '6--6--6--6--6-5-', '6--..6--..6-..5-'],
    bass: ['0-0-7-0-0-0-7-a-', '0--0--0-4--4--a-', '0-..0-7-0-..4-a-', '0-0-7-0-4-0-a---'],
    arp: ['4.3.2.4.3.2.4.2.', '4..3..2..3..4.5.', '43214321', '5.4.3.2.4.3.2.1.'],
    drums: [GROOVES.chorus, GROOVES.chorusBusy, GROOVES.chorus, GROOVES.chorusBusy],
    crash: true,
    brightness: [6500, 8000],
  },
  {
    name: 'bridge',
    bars: 16,
    key: F,
    chords: [5, 2, 3, 0, 5, 2, 1, 4, 3, 0, 1, 5, 3, [2, 5], 1, 4],
    sevenths: true,
    lead: [
      '0-------4-------',
      '..5---4-2-------',
      '0---2---4---5---',
      '7-----------....',
      '4-------2-------',
      '..0---2-4-------',
      '5---4---2---0---',
      REST,
    ],
    wave: 'sine',
    keys: [REST, '4-------4-------', '..5---..5---....', '5---..5---..5---'],
    bass: ['0---------------', '0-------4-------', '0-----0-4-----a-', '0---4---7---a---'],
    arp: [
      '0---1---2---3---',
      '0.1.2.3.4.3.2.1.4.3.2.1.2.1.0.1.',
      '0..2..4..3..2.1.',
      '2.3.4.3.2.3.5.3.',
    ],
    drums: [GROOVES.none, GROOVES.hats, GROOVES.halfTime, GROOVES.halfTime],
    brightness: [2200, 5000],
  },
  {
    name: 'breakdown',
    bars: 8,
    key: C,
    chords: [3, 2, 1, 0, 3, 5, 1, 4],
    sevenths: true,
    lead: [
      REST,
      '........4---2---',
      '0---------------',
      REST,
      REST,
      '....0-2-4---5---',
      '4---',
      REST,
    ],
    wave: 'sine',
    keys: ['5---------------', '..4---......4---'],
    bass: [REST, '0---------------'],
    arp: ['....4.......3...', '3.....2.....1.2.'],
    drums: [GROOVES.none],
    brightness: [1800, 2600],
  },
  {
    name: 'last build',
    bars: 4,
    key: D,
    chords: [1, 2, 3, 4],
    lead: ['0---2---4---2---', '0---2---4---5---', '4-5-4-5-4-5-7---', REST],
    wave: 'triangle',
    keys: ['5-..5-..5-..5-..5-5-5-5-5-5-5-5-'],
    bass: ['0---0---0---0---0-0-0-0-0-0-0-0-'],
    arp: ['0.1.2.3.4.3.2.1.0123432101234321'],
    drums: [GROOVES.build],
    brightness: [1600, 8000],
  },
  {
    name: 'finale',
    bars: 16,
    key: D,
    chords: [3, 4, 2, 5, 3, 4, 0, 0, 5, 3, 0, 4, 3, [3, 4], 0, [1, 4]],
    lead: [
      '4---4-2-5---4---',
      '4---2-4-7-----5-',
      '4---4-2-5---4-2-',
      '4-2-0-----..0-2-',
      '4---4-2-5---4---',
      '4---5-7-9-----7-',
      '7---5-4-5---4-2-',
      '4-----------....',
    ],
    wave: 'triangle',
    harmony: true,
    keys: ['6--..6--..6-..5-', '6--6--6-..6-..6-', '..6-..6-..6-..6-', '6--..6--..6-6-6-'],
    bass: ['0-..0-0-7-0-4-a-', '0-7-0-7-0-7-0-a-', '0-0-7-0-4-0-7-a-', '0-..0-0-7-0-4-a-'],
    arp: ['4321432143214321', '4.3.2.4.3.2.5.3.', '5.4.3.4.5.4.3.2.', '43215432'],
    drums: [GROOVES.chorus, GROOVES.chorusBusy, GROOVES.chorus, GROOVES.chorusBusy],
    crash: true,
    brightness: [7000, 8500],
  },
  {
    name: 'outro',
    bars: 8,
    key: D,
    chords: [0, 2, 3, 1, 0, 5, 3, 3],
    sevenths: true,
    lead: ['4---2---0-------', REST, '..0-2-4-5---4---', REST, '4---2---0---', REST, '2---', REST],
    wave: 'sine',
    keys: ['5-------..4---..', REST],
    bass: ['0-------4-----a-', '0---------------'],
    arp: ['0.1.2.3.2.1.2.1.', '0...2...3...1...'],
    drums: [GROOVES.hats, GROOVES.none],
    brightness: [4500, 1500],
  },
];

const STARTS = SECTIONS.map((_, index) =>
  SECTIONS.slice(0, index).reduce((steps, { bars }) => steps + bars * STEPS_PER_BAR, 0)
);

export const SONG_STEPS = SECTIONS.reduce((steps, { bars }) => steps + bars * STEPS_PER_BAR, 0);

/** Everything that depends on the position within the song. */
interface Moment {
  section: MusicSection;
  index: number;
  step: number;
  round: number;
  stepInSection: number;
  bar: number;
  phrase: number;
  position: number;
  root: number;
  chordStarts: boolean;
  /** Steps until the next chord. */
  remaining: number;
}

function momentAt(step: number): Moment {
  const stepInSong = step % SONG_STEPS;
  const index = STARTS.filter(start => start <= stepInSong).length - 1;
  const section = SECTIONS[index];
  const stepInSection = stepInSong - STARTS[index];
  const bar = Math.floor(stepInSection / STEPS_PER_BAR);
  const position = stepInSection % STEPS_PER_BAR;
  const chord = section.chords[bar % section.chords.length];
  const split = Array.isArray(chord);
  const chordSteps = split ? STEPS_PER_BAR / 2 : STEPS_PER_BAR;
  return {
    section,
    index,
    step,
    round: Math.floor(step / SONG_STEPS),
    stepInSection,
    bar,
    phrase: Math.floor(bar / BARS_PER_PHRASE),
    position,
    root: split ? chord[Math.floor(position / chordSteps)] : chord,
    chordStarts: position % chordSteps === 0,
    remaining: chordSteps - (position % chordSteps),
  };
}

/** A number from 0 to 1 that only depends on the arguments, so the song is the same every time. */
function random(...seeds: number[]): number {
  let hash = 2166136261;
  for (const seed of seeds) {
    hash = Math.imul(hash ^ seed, 16777619);
    hash = Math.imul(hash ^ (hash >>> 15), 2246822519);
  }
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

function choose<T>(options: readonly T[], ...seeds: number[]): T {
  return options[Math.floor(random(...seeds) * options.length)];
}

function scalePitch(key: number, degree: number): number {
  const octave = Math.floor(degree / MAJOR.length);
  return key + 12 * octave + MAJOR[degree - octave * MAJOR.length];
}

/** The same scale degree in the octave that starts at the given pitch. */
function degreeFrom(key: number, degree: number, lowest: number): number {
  const octaves = Math.ceil((lowest - scalePitch(key, degree)) / 12);
  return degree + octaves * MAJOR.length;
}

function hit(
  pattern: Pattern,
  position: number
): { value: string; digit: number; steps: number } | undefined {
  const value = pattern[position % pattern.length];
  if (!/[\da]/.test(value)) return undefined;
  const steps = /^.-*/.exec(pattern.slice(position % pattern.length))![0].length;
  return { value, digit: Number(value), steps };
}

function phrasePattern(patterns: Pattern[], { phrase, stepInSection }: Moment) {
  const pattern = patterns[phrase % patterns.length];
  return hit(pattern, stepInSection % (BARS_PER_PHRASE * STEPS_PER_BAR));
}

/** Beats are louder than the notes in between, and no two notes are exactly equal. */
function accent({ position, step }: Moment, salt: number): number {
  const beat = [1, 0.8, 0.88, 0.8][position % 4];
  return beat * (0.88 + 0.12 * random(step, salt));
}

function chordNotes(moment: Moment, voice: MusicVoice, lowest: number, rest: Partial<MusicNote>) {
  const { key, sevenths } = moment.section;
  const tones = voice === 'pad' && sevenths ? [0, 2, 4, 6] : [0, 2, 4];
  return tones.map(tone => ({
    voice,
    pitch: scalePitch(key, degreeFrom(key, moment.root + tone, lowest)),
    steps: moment.remaining,
    velocity: 1,
    ...rest,
  }));
}

function pad(moment: Moment): MusicNote[] {
  return moment.chordStarts ? chordNotes(moment, 'pad', 54, {}) : [];
}

function keys(moment: Moment): MusicNote[] {
  const note = phrasePattern(moment.section.keys, moment);
  if (!note) return [];
  return chordNotes(moment, 'keys', 60, {
    steps: Math.min(note.steps, moment.remaining),
    velocity: (note.digit / 9) * accent(moment, 1),
  });
}

function bass(moment: Moment): MusicNote[] {
  const { section, root, remaining } = moment;
  // a chord that comes in the middle of a bar needs its root, whatever the pattern does there
  const struck = moment.chordStarts && moment.position > 0;
  const note =
    phrasePattern(section.bass, moment) ?? (struck && { value: '0', digit: 0, steps: 2 });
  if (!note) return [];
  const degree = degreeFrom(section.key, root, 36);
  return [
    {
      voice: 'bass',
      pitch: note.value === 'a' ? approach(moment) : scalePitch(section.key, degree + note.digit),
      steps: Math.min(note.steps, remaining),
      velocity: 0.8 * accent(moment, 2),
    },
  ];
}

/** The note of the current key just below the next root, so that the bass walks there even if the key changes. */
function approach({ section, step, remaining }: Moment): number {
  const next = momentAt(step + remaining);
  const target = scalePitch(next.section.key, degreeFrom(next.section.key, next.root, 36));
  const degree = Array.from({ length: 21 }, (_, index) => index - 21);
  return Math.max(
    ...degree.map(value => scalePitch(section.key, value)).filter(pitch => pitch < target)
  );
}

function arp(moment: Moment): MusicNote[] {
  const { section, root, remaining } = moment;
  const note = phrasePattern(section.arp, moment);
  if (!note) return [];
  const degree = degreeFrom(section.key, root, 57) + ARPEGGIO[note.digit];
  return [
    {
      voice: 'arp',
      pitch: scalePitch(section.key, degree),
      steps: Math.min(note.steps, remaining),
      velocity: 0.7 * accent(moment, 3),
    },
  ];
}

const VARIATIONS: ((pattern: Pattern) => Pattern)[] = [
  // ends on another note
  pattern =>
    pattern.replace(
      /\d(?=\D*$)/,
      last => `${Number(last) < 3 ? Number(last) + 2 : Number(last) - 2}`
    ),
  // splits a long note
  pattern => pattern.replace(/(\d)---/, (_, note) => `${note}-${Math.min(9, Number(note) + 1)}-`),
  // joins two short notes
  pattern => pattern.replace(/(\d)-\d-/, '$1---'),
  // starts later
  pattern => pattern.replace(/^(\d)---/, '..$1-'),
];

function leadPattern({ section, index, round, bar }: Moment): Pattern {
  const pattern = section.lead[bar % section.lead.length].padEnd(STEPS_PER_BAR, '.');
  // the first time a melody is stated plainly, otherwise the variations would not be heard as such
  if (bar < BARS_PER_PHRASE && round === 0) return pattern;
  return choose(VARIATIONS, index, round, bar)(pattern);
}

function lead(moment: Moment): MusicNote[] {
  const { section, root, position } = moment;
  const note = hit(leadPattern(moment), position);
  if (!note) return [];
  const { key } = section;
  const anchors = [0, 2, 4].map(tone => degreeFrom(key, root + tone, 62));
  const distance = (degree: number) => Math.abs(scalePitch(key, degree) - 67);
  const anchor = anchors.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  // passing notes may be any note of the key, but whatever is accented or held has to fit the chord
  const stable = position % 4 === 0 || note.steps >= 4;
  const isChordTone = (degree: number) => [0, 2, 4].includes((((degree - root) % 7) + 7) % 7);
  const chordToneBelow = (degree: number): number =>
    isChordTone(degree) ? degree : chordToneBelow(degree - 1);
  const raw = anchor + note.digit;
  const degree = stable ? chordToneBelow(raw) : raw;
  const { steps } = note;
  const { wave } = section;
  const velocity = 0.85 * accent(moment, 4);
  const notes: MusicNote[] = [
    { voice: 'lead', pitch: scalePitch(key, degree), steps, velocity, wave },
  ];
  if (section.harmony) {
    const second = stable ? chordToneBelow(degree - 1) : degree - 2;
    const pitch = scalePitch(key, second);
    notes.push({ voice: 'harmony', pitch, steps, velocity: velocity * 0.7, wave });
  }
  return notes;
}

function drums(moment: Moment): MusicNote[] {
  const { section, index, round, bar, phrase, position, stepInSection } = moment;
  const groove: Groove = section.drums[phrase % section.drums.length];
  const builds = (groove.snare?.length ?? 0) > STEPS_PER_BAR;
  const closing = bar === section.bars - 1 || (bar + 1) % (2 * BARS_PER_PHRASE) === 0;
  const fills = closing && !builds && !!groove.snare;
  const play = (voice: MusicVoice, pattern: Pattern | undefined, steps = 1): MusicNote[] => {
    const note = pattern && hit(pattern, stepInSection % (BARS_PER_PHRASE * STEPS_PER_BAR));
    if (!note) return [];
    const velocity = (note.digit / 9) * (0.9 + 0.1 * random(moment.step, voice.length));
    return [{ voice, steps, velocity }];
  };
  const makesRoom = fills && position >= STEPS_PER_BAR / 2;
  const crashes = section.crash && stepInSection % (8 * STEPS_PER_BAR) === 0;
  return [
    ...play('kick', groove.kick),
    ...play('snare', fills ? choose(FILLS, index, round, bar) : groove.snare),
    ...play('hat', makesRoom ? undefined : groove.hat),
    ...play('openHat', makesRoom ? undefined : groove.openHat, 2),
    ...(crashes ? [{ voice: 'cymbal' as const, steps: STEPS_PER_BAR, velocity: 0.7 }] : []),
  ];
}

/** The notes that start at the given step, a sixteenth each, counted from the start of the presentation. */
export function notesAt(step: number): MusicNote[] {
  const moment = momentAt(step);
  return [pad, keys, bass, arp, lead, drums].flatMap(part => part(moment));
}

/** Cutoff frequency of the filter. The ear hears ratios, so it moves by equal ratios. */
export function brightnessAt(step: number): number {
  const { section, stepInSection } = momentAt(step);
  const [from, to] = section.brightness;
  return from * (to / from) ** (stepInSection / (section.bars * STEPS_PER_BAR));
}
