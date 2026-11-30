import { TestBed } from '@angular/core/testing';
import { buildWrapSlides, WrapMatrix, WrapSlide } from '../components/wrap/wrap-slides';
import { wrapFixture } from '../components/wrap/wrap-test-data';
import { WRAP_LOGO_LOADER, WrapShareService } from './wrap-share.service';

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface DrawnText extends Box {
  text: string;
  color: string;
  size: number;
  bold: boolean;
  rotated: boolean;
}

const SLIP: Box = { left: 90, right: 990, top: 110, bottom: 1190 };
const LONG =
  'Ein ausgesprochen langer Text über Laborverbrauchsmaterial und Netzwerktechnik '.repeat(3);

describe('WrapShareService', () => {
  const slides = buildWrapSlides(wrapFixture());
  const slide = slides.find(s => s.id === 'orders')!;
  let service: WrapShareService;
  let share: jasmine.Spy;
  let canShare: jasmine.Spy;
  let download: jasmine.Spy;
  let write: jasmine.Spy;
  let clipboard: { write: jasmine.Spy } | undefined;
  let loadLogo: jasmine.Spy;

  beforeEach(() => {
    loadLogo = jasmine.createSpy('loadLogo').and.callFake(async () => pinkLogo());
    TestBed.configureTestingModule({
      providers: [{ provide: WRAP_LOGO_LOADER, useFactory: () => loadLogo }],
    });
    service = TestBed.inject(WrapShareService);
    share = jasmine.createSpy('share').and.resolveTo();
    canShare = jasmine.createSpy('canShare').and.returnValue(true);
    write = jasmine.createSpy('write').and.resolveTo();
    clipboard = { write };
    spyOnProperty(globalThis, 'navigator').and.callFake(
      () => ({ share, canShare, clipboard }) as any
    );
    download = spyOn(HTMLAnchorElement.prototype, 'click');
  });

  const image = () => service.createImage(slide, 2025, 'Dana Demo');

  it('creates a png of the slide', async () => {
    const file = await image();
    expect(file.type).toBe('image/png');
    expect(file.name).toBe('besy-rueckblick-2025-orders.png');
    const bitmap = await createImageBitmap(file);
    expect([bitmap.width, bitmap.height]).toEqual([1080, 1350]);
  });

  it('saves the image as a file', async () => {
    const file = await image();
    let saved = '';
    download.and.callFake(function (this: HTMLAnchorElement) {
      saved = this.download;
    });
    service.save(file);
    expect(saved).toBe('besy-rueckblick-2025-orders.png');
  });

  // chat programs such as Webex accept a pasted image, but not a pasted file
  it('copies the image itself and not a file', async () => {
    const file = await image();
    expect(await service.copy(file)).toBeTrue();
    const [item]: ClipboardItem[] = write.calls.mostRecent().args[0];
    expect(item.types).toEqual(['image/png']);
    const copied = await createImageBitmap(await item.getType('image/png'));
    expect([copied.width, copied.height]).toEqual([1080, 1350]);
  });

  it('reports that copying failed', async () => {
    write.and.rejectWith(new DOMException('no', 'NotAllowedError'));
    expect(await service.copy(await image())).toBeFalse();
  });

  it('knows whether the browser can copy images', () => {
    expect(service.canCopy()).toBeTrue();
    clipboard = undefined;
    expect(service.canCopy()).toBeFalse();
  });

  it('knows whether the browser can share files', async () => {
    const file = await image();
    expect(service.canShare(file)).toBeTrue();
    canShare.and.returnValue(false);
    expect(service.canShare(file)).toBeFalse();
  });

  it('hands the image to the share sheet', async () => {
    const file = await image();
    expect(await service.share(file, 2025)).toBeTrue();
    expect(share.calls.mostRecent().args[0].files).toEqual([file]);
    expect(download).not.toHaveBeenCalled();
  });

  for (const name of ['AbortError', 'InvalidStateError']) {
    it(`does not take ${name} for a failure`, async () => {
      share.and.rejectWith(new DOMException('closed or still open', name));
      expect(await service.share(await image(), 2025)).toBeTrue();
    });
  }

  it('reports that sharing failed', async () => {
    share.and.rejectWith(new DOMException('no', 'NotAllowedError'));
    expect(await service.share(await image(), 2025)).toBeFalse();
    expect(download).not.toHaveBeenCalled();
  });

  function drawnTexts(id: string, sharedBy: string | undefined): string[] {
    const fillText = spyOn(CanvasRenderingContext2D.prototype, 'fillText').and.callThrough();
    service.render(slides.find(s => s.id === id)!, 2025, sharedBy);
    return fillText.calls.allArgs().map(args => args[0]);
  }

  it('names the person who shares the image', () => {
    expect(drawnTexts('orders', 'Dana Demo')).toContain('Geteilt von Dana Demo');
  });

  it('leaves the sender out if the name is unknown', () => {
    expect(drawnTexts('orders', undefined).join()).not.toContain('Geteilt von');
  });

  it('draws the whole ranking', () => {
    const texts = drawnTexts('rank-orders', 'Dana Demo');
    for (const name of ['Kollege 1', 'Kollege 2', 'Dana Demo', 'Kollege 4', 'Kollege 5']) {
      expect(texts).toContain(name);
    }
  });

  it('speaks about the sender instead of addressing the recipient', () => {
    const texts = drawnTexts('rank-orders', 'Dana Demo').join(' ');
    expect(texts).toContain('Dana Demo ist auf Platz 3 von 5.');
    expect(texts).not.toContain('Du bist');
  });

  it('does not cut off long names in the first three places', () => {
    const name = 'Sophia-Charlotte Vonundzu-Langname';
    const ranking = [{ place: 1, name, value: '1', me: false }];
    const fillText = spyOn(CanvasRenderingContext2D.prototype, 'fillText').and.callThrough();
    service.render({ ...slides.find(s => s.id === 'rank-orders')!, ranking }, 2025, 'x');
    expect(fillText.calls.allArgs().map(args => args[0])).toContain(name);
  });

  describe('rest of a ranking', () => {
    const people = (count: number, name: string, value: string, me = -1) =>
      Array.from({ length: count }, (_, i) => ({
        place: i + 1,
        name: `${name} ${i + 1}`,
        value,
        me: i === me,
      }));
    const drawn = (ranking: WrapSlide['ranking']) => {
      const ranked = slides.find(s => s.id === 'rank-orders')!;
      return draw({ ...ranked, ranking }, 'Dana Demo').texts;
    };

    it('does not cut off names where one column is enough', () => {
      const texts = drawn(people(9, 'Sophia-Charlotte Beispiel', '2,6 Änderungen')).map(
        t => t.text
      );
      for (let i = 4; i <= 9; i++) expect(texts).toContain(`Sophia-Charlotte Beispiel ${i}`);
    });

    it('prefers fewer readable entries over two columns of fragments', () => {
      const texts = drawn(people(40, 'Leonie Platzhalter für Prof. Ada', '11 Bestellungen'));
      const names = texts.filter(t => t.text.startsWith('Leonie'));
      expect(names.length).toBeGreaterThan(5);
      expect(names.every(t => /\d+$/.test(t.text))).toBeTrue();
      expect(texts.map(t => t.text)).toContain(`und ${40 - names.length} weitere`);
    });

    it('always shows the own row', () => {
      const texts = drawn(people(40, 'Leonie Platzhalter für Prof. Ada', '11 Bestellungen', 38));
      expect(texts.map(t => t.text)).toContain('Leonie Platzhalter für Prof. Ada 39');
    });

    it('uses two columns for many short names', () => {
      const texts = drawn(people(20, 'Person', '7 Stück'));
      const names = texts.filter(t => t.text.startsWith('Person '));
      expect(names.length).toBe(20);
      expect(new Set(names.slice(3).map(t => Math.round(t.left))).size).toBe(2);
    });
  });

  it('draws a list in ink even after a muted comparison', () => {
    const list = [{ name: 'Zeile', value: '1' }];
    const { texts } = draw({ ...slide, lines: [], compare: 'Vorjahr: 1', list });
    expect(texts.find(t => t.text === 'Zeile')!.color).toBe('#0d1d38');
  });

  it('says how many entries did not fit', () => {
    const rest = Array.from({ length: 80 }, (_, i) => ({
      place: i + 1,
      name: `Person ${i + 1}`,
      value: '1',
      me: false,
    }));
    const fillText = spyOn(CanvasRenderingContext2D.prototype, 'fillText').and.callThrough();
    service.render({ ...slides.find(s => s.id === 'rank-orders')!, ranking: rest }, 2025, 'x');
    const texts = fillText.calls.allArgs().map(args => args[0]);
    const drawn = texts.filter(t => /^Person \d+$/.test(t)).length;
    expect(texts).toContain(`und ${80 - drawn} weitere`);
  });

  it('draws every slide without errors', () => {
    for (const s of slides) expect(() => service.render(s, 2025, 'Dana Demo')).not.toThrow();
  });

  function pinkLogo(): HTMLCanvasElement {
    const logo = document.createElement('canvas');
    logo.width = logo.height = 512;
    const ctx = logo.getContext('2d')!;
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, 512, 512);
    return logo;
  }

  async function canvasOf(file: File): Promise<HTMLCanvasElement> {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
    return canvas;
  }

  /** Area covered by the pink test logo. */
  function logoBox(canvas: HTMLCanvasElement): Box | undefined {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 250 || data[i + 1] > 5 || data[i + 2] < 250) continue;
      const x = (i / 4) % canvas.width;
      const y = Math.floor(i / 4 / canvas.width);
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x + 1);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y + 1);
    }
    return box.right > 0 ? box : undefined;
  }

  /** Renders the slide and tells where each text ended up on the image. */
  function draw(
    drawnSlide: WrapSlide,
    sharedBy: string | undefined = 'Dana Demo',
    logo?: CanvasImageSource
  ) {
    const texts: DrawnText[] = [];
    const rects: (Box & { color: string })[] = [];
    const rings: { x: number; y: number; radius: number }[] = [];
    const proto = CanvasRenderingContext2D.prototype;
    const { fillText, fillRect, arc } = proto;
    spyOn(proto, 'fillText').and.callFake(function (
      this: CanvasRenderingContext2D,
      text: string,
      x: number,
      y: number
    ) {
      const m = this.measureText(text);
      const matrix = this.getTransform();
      const corners = [
        [x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent],
        [x + m.actualBoundingBoxRight, y - m.actualBoundingBoxAscent],
        [x - m.actualBoundingBoxLeft, y + m.actualBoundingBoxDescent],
        [x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent],
      ].map(([px, py]) => matrix.transformPoint({ x: px, y: py }));
      texts.push({
        text,
        color: this.fillStyle as string,
        size: Number.parseFloat(/([\d.]+)px/.exec(this.font)![1]),
        bold: /^(700|bold)/.test(this.font),
        rotated: Math.abs(matrix.b) > 0.01,
        left: Math.min(...corners.map(c => c.x)),
        right: Math.max(...corners.map(c => c.x)),
        top: Math.min(...corners.map(c => c.y)),
        bottom: Math.max(...corners.map(c => c.y)),
      });
      fillText.call(this, text, x, y);
    });
    spyOn(proto, 'fillRect').and.callFake(function (
      this: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number
    ) {
      rects.push({ left: x, right: x + w, top: y, bottom: y + h, color: this.fillStyle as string });
      fillRect.call(this, x, y, w, h);
    });
    spyOn(proto, 'arc').and.callFake(function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<typeof arc>
    ) {
      const { e, f } = this.getTransform();
      if (args[2] > 80) rings.push({ x: e + args[0], y: f + args[1], radius: args[2] });
      arc.apply(this, args);
    });
    const canvas = service.render(drawnSlide, 2025, sharedBy, logo);
    const footer = (t: DrawnText) => t.text.startsWith('BeSy Rückblick') || t.top > SLIP.bottom;
    return {
      canvas,
      all: texts,
      texts: texts.filter(t => !footer(t)),
      footer: texts.filter(footer),
      // the first two are the background and the slip
      rects: rects.slice(2),
      rings,
    };
  }

  function find(texts: DrawnText[], text: string): DrawnText {
    const found = texts.find(t => t.text === text);
    if (!found) throw new Error(`"${text}" was not drawn: ${texts.map(t => t.text).join(' | ')}`);
    return found;
  }

  function overlap(a: Box, b: Box): boolean {
    return (
      a.left < b.right - 0.5 &&
      b.left < a.right - 0.5 &&
      a.top < b.bottom - 0.5 &&
      b.top < a.bottom - 0.5
    );
  }

  function expectReadable(texts: DrawnText[]): void {
    for (const t of texts) {
      const inside =
        t.left >= SLIP.left &&
        t.right <= SLIP.right &&
        t.top >= SLIP.top &&
        t.bottom <= SLIP.bottom;
      expect(inside).withContext(`"${t.text}" stays on the slip`).toBeTrue();
      expect(t.size).withContext(`size of "${t.text}"`).toBeGreaterThanOrEqual(18);
    }
    const pairs = texts.flatMap((a, i) => texts.slice(i + 1).map(b => [a, b]));
    const colliding = pairs.filter(([a, b]) => overlap(a, b)).map(([a, b]) => [a.text, b.text]);
    expect(colliding).withContext('overlapping texts').toEqual([]);
  }

  const plain: WrapSlide = {
    id: 'plain',
    section: 'own',
    tone: 'navy',
    title: 'Dein stärkster Monat',
    headline: 'März',
    lines: ['12 Bestellungen'],
    shareable: true,
  };

  describe('logo', () => {
    it('is loaded ahead of the click and only once', async () => {
      expect(loadLogo).toHaveBeenCalledTimes(1);
      await image();
      await image();
      expect(loadLogo).toHaveBeenCalledTimes(1);
    });

    it('is on the shared image, below the slip', async () => {
      const box = logoBox(await canvasOf(await image()))!;
      expect(box).toBeDefined();
      expect(box.top).toBeGreaterThan(SLIP.bottom);
      expect(box.bottom).toBeLessThan(1350);
      expect(box.left).toBeGreaterThanOrEqual(SLIP.left);
    });

    it('delays the image until it is loaded', async () => {
      let finish!: (logo: HTMLCanvasElement) => void;
      loadLogo.and.returnValue(new Promise(resolve => (finish = resolve)));
      TestBed.resetTestingModule().configureTestingModule({
        providers: [{ provide: WRAP_LOGO_LOADER, useFactory: () => loadLogo }],
      });
      let done = false;
      const result = TestBed.inject(WrapShareService).createImage(slide, 2025, 'Dana Demo');
      void result.then(() => (done = true));
      await new Promise(resolve => setTimeout(resolve, 150));
      expect(done).toBeFalse();
      finish(pinkLogo());
      expect(logoBox(await canvasOf(await result))).toBeDefined();
    });

    const failures: [string, () => Promise<never>][] = [
      ['cannot be loaded', () => Promise.reject(new Error('404'))],
      [
        'cannot even be requested',
        () => {
          throw new Error('broken');
        },
      ],
      ['never arrives', () => new Promise(() => {})],
    ];
    for (const [name, load] of failures) {
      it(`is left out if it ${name}`, async () => {
        loadLogo.and.callFake(load);
        TestBed.resetTestingModule().configureTestingModule({
          providers: [{ provide: WRAP_LOGO_LOADER, useFactory: () => loadLogo }],
        });
        service = TestBed.inject(WrapShareService);
        expect(logoBox(await canvasOf(await image()))).toBeUndefined();
      });
    }

    it('comes from the assets and must not taint the canvas', async () => {
      TestBed.resetTestingModule();
      const src = spyOnProperty(HTMLImageElement.prototype, 'src', 'set');
      spyOn(HTMLImageElement.prototype, 'decode').and.resolveTo();
      const image = (await TestBed.inject(WRAP_LOGO_LOADER)()) as HTMLImageElement;
      expect(src).toHaveBeenCalledOnceWith('assets/pics/favicon.png');
      expect(image.crossOrigin).toBe('anonymous');
    });

    for (const sharedBy of ['Dana Demo', 'Sophia-Charlotte Vonundzu-Langname '.repeat(3)]) {
      it(`does not collide with the footer of ${sharedBy}`, () => {
        const { canvas, footer } = draw(slide, sharedBy, pinkLogo());
        const box = logoBox(canvas)!;
        expect(footer.map(t => t.text.slice(0, 12))).toEqual(['BeSy Rückbli', 'Geteilt von ']);
        for (const t of footer) {
          expect(t.left).toBeGreaterThan(box.right);
          expect(t.right).toBeLessThanOrEqual(SLIP.right);
          expect(t.top).toBeGreaterThan(SLIP.bottom);
          expect(t.bottom).toBeLessThan(1350);
        }
        expect(overlap(footer[0], footer[1])).toBeFalse();
      });
    }

    it('is optional when rendering', () => {
      const { canvas, footer } = draw(slide, 'Dana Demo');
      expect(logoBox(canvas)).toBeUndefined();
      expect((footer[0].left + footer[0].right) / 2).toBeCloseTo(540, -1);
    });

    it('is next to the name of the app if the sender is unknown', () => {
      const { footer } = draw({ ...slide, tone: 'sand' }, '', pinkLogo());
      expect(footer.map(t => t.text)).toEqual(['BeSy Rückblick 2025']);
    });
  });

  describe('own place', () => {
    const ranked = slides.find(s => s.id === 'rank-orders')!;

    for (const myPlace of [1, 23, 128]) {
      it(`stamps place ${myPlace} into the upper right corner`, () => {
        const { texts, rings } = draw({ ...plain, myPlace });
        expect(rings.length).toBe(1);
        const [ring] = rings;
        expect(ring.radius).toBeCloseTo(93, -1);
        expect(ring.x).toBeGreaterThan(750);
        expect(ring.x + ring.radius).toBeLessThan(SLIP.right - 20);
        expect(ring.y - ring.radius).toBeGreaterThan(SLIP.top + 20);
        expect(ring.y).toBeLessThan(300);
        const word = find(texts, 'Platz');
        const place = find(texts, String(myPlace));
        expect(word.bottom).toBeLessThanOrEqual(place.top);
        expect(place.size).toBeGreaterThan(2 * word.size);
        for (const t of [word, place]) {
          expect(t.color).toBe('#b6163d');
          expect(t.rotated).toBeTrue();
          const reach = [t.left, t.right].flatMap(x =>
            [t.top, t.bottom].map(y => Math.hypot(x - ring.x, y - ring.y))
          );
          expect(Math.max(...reach))
            .withContext(t.text)
            .toBeLessThan(ring.radius - 4);
        }
      });
    }

    const layouts: [string, WrapSlide][] = [
      ['a single value', { ...plain, value: undefined, headline: LONG, lines: [LONG, LONG] }],
      ['a ranking', { ...ranked, title: LONG, lines: [LONG] }],
      ['a short ranking', { ...ranked, title: 'Meiste', lines: [] }],
      ['bars', { ...slides.find(s => s.id === 'months')!, title: LONG, compare: LONG }],
      ['a list', { ...slides.find(s => s.id === 'suppliers')!, title: LONG }],
    ];
    for (const [name, layout] of layouts) {
      it(`is not covered by the texts of ${name}`, () => {
        const { texts, rings } = draw({ ...layout, myPlace: 128 });
        const [{ x, y, radius }] = rings;
        const box = {
          left: x - radius,
          right: x + radius,
          top: y - radius,
          bottom: y + radius,
        };
        const others = texts.filter(t => !['Platz', '128'].includes(t.text));
        expect(others.filter(t => overlap(t, box)).map(t => t.text)).toEqual([]);
        expectReadable(others);
      });
    }

    it('is left out if there is none', () => {
      expect(draw({ ...ranked, myPlace: undefined }).rings).toEqual([]);
    });
  });

  describe('bars', () => {
    const values = [0, 3, 1234, 17, 256, 88, 1, 12, 0, 1100, 999, 7];
    const barSlide = (count: number, factor = 1): WrapSlide => ({
      ...plain,
      bars: Array.from({ length: count }, (_, i) => ({
        label: count < 24 || i % 6 === 0 ? String(i) : '',
        value: values[i % values.length] * factor,
        highlight: i === 2,
      })),
    });

    for (const count of [7, 12, 24]) {
      for (const factor of [1, 1000]) {
        it(`shows the values above ${count} bars (times ${factor})`, () => {
          const barsShown = barSlide(count, factor);
          const { texts, rects } = draw(barsShown);
          expectReadable(texts);
          const format = new Intl.NumberFormat('de-DE').format;
          expect(rects.length).toBe(count);
          barsShown.bars!.forEach(({ value }, i) => {
            if (!value) return;
            const center = (rects[i].left + rects[i].right) / 2;
            const label = texts.find(
              t => t.text === format(value) && Math.abs((t.left + t.right) / 2 - center) < 4
            )!;
            expect(label).withContext(`value of bar ${i}`).toBeDefined();
            expect(label.size).toBeGreaterThanOrEqual(22);
            expect(label.bottom).toBeLessThanOrEqual(rects[i].top);
            expect(rects[i].top - label.bottom).toBeLessThan(24);
          });
          const zeroLabels = texts.filter(t => t.text === '0' && t.bottom < rects[0].top);
          expect(zeroLabels).toEqual([]);
        });
      }
    }

    it('lays small values out horizontally, even for every hour of the day', () => {
      const { texts } = draw({
        ...plain,
        bars: Array.from({ length: 24 }, (_, i) => ({ label: '', value: i + 1, highlight: false })),
      });
      expect(texts.filter(t => t.rotated)).toEqual([]);
      expectReadable(texts);
    });

    it('keeps the highest bar below long texts', () => {
      const { texts, rects } = draw({
        ...barSlide(24),
        title: LONG,
        headline: LONG,
        compare: LONG,
        lines: [LONG, LONG],
      });
      expectReadable(texts);
      for (const rect of rects) expect(texts.filter(t => overlap(t, rect))).toEqual([]);
      expect(Math.max(...rects.map(r => r.bottom - r.top))).toBeGreaterThan(80);
    });
  });

  describe('comparison with the previous year', () => {
    it('is a small line between the value and the lines', () => {
      const { texts } = draw({ ...plain, compare: '2024 waren es 9' });
      const compare = find(texts, '2024 waren es 9');
      expect(compare.size).toBe(32);
      expect(compare.color).toBe('#485c7d');
      expect(compare.top).toBeGreaterThan(find(texts, 'März').bottom);
      expect(compare.bottom).toBeLessThan(find(texts, '12 Bestellungen').top);
      expectReadable(texts);
    });

    it('does not color the texts after it', () => {
      const { texts } = draw({ ...plain, compare: '2024 waren es 9' });
      expect(find(texts, '12 Bestellungen').color).toBe('#0d1d38');
    });

    it('stays on one line', () => {
      const { texts } = draw({ ...plain, compare: LONG });
      const muted = texts.filter(t => t.color === '#485c7d');
      expect(muted.length).toBe(1);
      expect(muted[0].text.endsWith('…')).toBeTrue();
      expectReadable(texts);
    });
  });

  describe('matrix', () => {
    const weekdays = [
      'Montag',
      'Dienstag',
      'Mittwoch',
      'Donnerstag',
      'Freitag',
      'Samstag',
      'Sonntag',
    ];
    const matrix = (rows: string[], columns: string[], me = -1): WrapMatrix => ({
      columns,
      rows: rows.map((label, r) => ({
        label,
        me: r === me,
        cells: columns.map((_, c) => ((r * 7 + c * 3) % 11) * 5),
      })),
    });
    const withMatrix = (m: WrapMatrix): WrapSlide => ({ ...plain, matrix: m });
    const hours = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
    const people = Array.from({ length: 30 }, (_, i) => `Sophia-Charlotte Vonundzu-Langname ${i}`);
    const states = ['Entwurf', 'In Bearbeitung', 'Versendet', 'Genehmigt', 'Abgelehnt', 'Erledigt'];

    const shapes: [string, WrapMatrix][] = [
      ['weekday by working hour', matrix(weekdays, hours(7, 18))],
      ['weekday by hour', matrix(weekdays, hours(0, 23))],
      ['few columns', matrix(['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun'], ['2024', '2025'])],
      ['persons by state', matrix(people, states, 12)],
      ['a single row', matrix(['Dana'], states)],
      ['a few persons by state', matrix(people.slice(0, 5), states, 1)],
    ];
    for (const [name, m] of shapes) {
      it(`fits on the slip as ${name}`, () => {
        const { texts, rects } = draw(withMatrix(m));
        expectReadable(texts);
        expect(rects.length % m.columns.length).toBe(0);
        for (const rect of rects) {
          expect(rect.right).toBeLessThanOrEqual(SLIP.right - 20);
          expect(rect.bottom).toBeLessThanOrEqual(SLIP.bottom - 20);
          const inside = texts.filter(t => overlap(t, rect));
          expect(inside.length).toBeLessThanOrEqual(1);
          for (const t of inside) {
            expect(t.left >= rect.left && t.right <= rect.right)
              .withContext(t.text)
              .toBeTrue();
            expect(t.top >= rect.top && t.bottom <= rect.bottom).toBeTrue();
          }
        }
      });
    }

    for (const [name, m] of shapes.slice(0, 3)) {
      it(`uses the remaining space and labels everything of ${name}`, () => {
        const { texts, rects } = draw(withMatrix(m));
        expect(rects.length).toBe(m.rows.length * m.columns.length);
        expect(Math.max(...rects.map(r => r.bottom))).toBeGreaterThan(SLIP.bottom - 160);
        const columnTop = Math.min(...rects.map(r => r.top));
        m.columns.forEach((column, i) => {
          const header = find(
            texts.filter(t => t.bottom <= columnTop && t.top > 350),
            column
          );
          const center = (rects[i].left + rects[i].right) / 2;
          expect((header.left + header.right) / 2).toBeCloseTo(center, -1);
        });
        m.rows.forEach((row, i) => {
          const label = find(texts, row.label);
          const first = rects[i * m.columns.length];
          expect(label.right).toBeLessThanOrEqual(first.left);
          expect(label.top).toBeGreaterThanOrEqual(first.top);
          expect(label.bottom).toBeLessThanOrEqual(first.bottom);
        });
      });
    }

    it('starts at the top like other slides with a chart', () => {
      expect(find(draw(withMatrix(shapes[0][1])).texts, plain.title).top).toBeLessThan(250);
    });

    it('turns column labels that do not fit horizontally', () => {
      const { texts } = draw(withMatrix(matrix(['A', 'B'], states)));
      expect(find(texts, 'In Bearbeitung').rotated).toBeTrue();
    });

    it('does not turn short column labels', () => {
      expect(draw(withMatrix(shapes[1][1])).texts.filter(t => t.rotated)).toEqual([]);
    });

    it('emphasizes the own row', () => {
      const { texts } = draw(withMatrix(matrix(['Anna', 'Dana', 'Emil'], ['2024', '2025'], 1)));
      expect(find(texts, 'Dana')).toEqual(
        jasmine.objectContaining({ bold: true, color: '#b6163d' })
      );
      for (const name of ['Anna', 'Emil']) {
        expect(find(texts, name)).toEqual(
          jasmine.objectContaining({ bold: false, color: '#0d1d38' })
        );
      }
    });

    it('colors the cells in proportion to the highest figure of all rows', () => {
      const { texts, rects } = draw(
        withMatrix({
          columns: ['a', 'b'],
          rows: [
            { label: 'x', cells: [0, 1000], me: false },
            { label: 'y', cells: [2000, 10], me: false },
          ],
        })
      );
      const redness = rects.map(r => 255 - Number.parseInt(r.color.slice(3, 5), 16));
      expect(redness[0]).toBeLessThan(15);
      expect(redness[3]).toBeGreaterThan(redness[0]);
      expect(redness[3]).toBeLessThan(40);
      expect(redness[1]).toBeGreaterThan(90);
      expect(redness[1]).toBeLessThan(160);
      expect(rects[2].color).toBe('#b6163d');
      expect(find(texts, '2.000').color).toBe('#ffffff');
      expect(find(texts, '10').color).toBe('#0d1d38');
    });

    it('leaves numbers out that do not fit into their cell', () => {
      const m = matrix(weekdays, hours(0, 23));
      m.rows[0].cells[0] = 123456789;
      const { texts } = draw(withMatrix(m));
      expect(texts.map(t => t.text)).not.toContain('123.456.789');
      expect(texts.map(t => t.text)).toContain('5');
    });

    it('turns the numbers if that makes them fit', () => {
      const m = matrix(weekdays, hours(0, 23));
      m.rows[0].cells[0] = 1234;
      const { texts } = draw(withMatrix(m));
      expect(find(texts, '1.234').rotated).toBeTrue();
      expectReadable(texts);
    });

    for (const me of [0, 12, 29]) {
      it(`shows as many rows as fit, including the own one at ${me}`, () => {
        const { texts, rects } = draw(withMatrix(matrix(people, states, me)));
        const shown = rects.length / states.length;
        expect(shown).toBeGreaterThan(10);
        expect(shown).toBeLessThan(30);
        expect(texts.map(t => t.text)).toContain(`und ${30 - shown} weitere`);
        const own = texts.filter(t => t.bold && t.color === '#b6163d');
        expect(own.length).toBe(1);
        expect(own[0].text).toContain('Sophia');
        // the space of the hint is all that is left over
        expect(Math.max(...rects.map(r => r.bottom))).toBeGreaterThan(SLIP.bottom - 130);
      });
    }

    it('does not announce missing rows if all of them fit', () => {
      const { texts } = draw(withMatrix(matrix(people.slice(0, 8), states)));
      expect(texts.map(t => t.text).join()).not.toContain('weitere');
    });

    it('can be empty', () => {
      expect(() => draw(withMatrix({ columns: [], rows: [] }))).not.toThrow();
    });

    it('copes with zeros only', () => {
      const m = matrix(weekdays, ['a']);
      m.rows.forEach(row => (row.cells = [0]));
      expectReadable(draw(withMatrix(m)).texts);
    });

    it('stays on the slip below long texts', () => {
      const { texts, rects } = draw({
        ...withMatrix(matrix(people, [LONG, ...states], 29)),
        myPlace: 128,
        title: LONG,
        headline: LONG,
        compare: LONG,
        lines: [LONG, LONG, LONG],
      });
      expectReadable(texts);
      expect(rects.length).toBeGreaterThan(3 * states.length);
    });
  });

  for (const { id } of slides) {
    it(`never lets long texts leave the slip on ${id}`, () => {
      const long = slides.find(s => s.id === id)!;
      const lines = Array.from({ length: 8 }, () => LONG);
      expectReadable(draw({ ...long, title: LONG, headline: LONG, value: undefined, lines }).texts);
    });
  }

  it('gives a long title a third line next to the own place', () => {
    const title = 'Höchstes Volumen in Euro über alle genehmigten Bestellungen';
    const { texts } = draw({ ...slides.find(s => s.id === 'rank-volume')!, title, myPlace: 2 });
    const drawn = texts.map(t => t.text).join(' ');
    expect(drawn).toContain(title);
  });

  it('keeps the size of texts that fit', () => {
    const { texts } = draw(slides.find(s => s.id === 'orders')!);
    expect(find(texts, 'So viel hast du angelegt').size).toBe(54);
    expect(find(texts, 'So viel hast du angelegt').bottom).toBeGreaterThan(500);
    expect(find(texts, 'Noch in Bearbeitung: 2').size).toBe(44);
  });
});
