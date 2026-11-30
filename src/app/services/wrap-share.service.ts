import { inject, Injectable, InjectionToken } from '@angular/core';
import { formatWrapValue } from '../components/wrap/wrap-format';
import { WrapListRow, WrapRankingRow, WrapSlide, WrapTone } from '../components/wrap/wrap-slides';
import {
  Area,
  fillTextMiddle,
  fit,
  fontOf,
  HEIGHT,
  INK,
  layoutText,
  MUTED,
  PADDING,
  RED,
  shrinkToFit,
  SLIP,
  SLIP_BOTTOM,
  TextBlock,
  WIDTH,
} from './wrap-share-canvas';
import { drawBars, drawMatrix } from './wrap-share-charts';

const BACKGROUNDS: Record<WrapTone, string> = {
  navy: '#193058',
  red: '#b6163d',
  sky: '#00aadc',
  sand: '#d5d5d5',
};

const LEFT = SLIP.x + PADDING;
const CONTENT_WIDTH = SLIP.width - 2 * PADDING;
const PLACE_RING = { x: SLIP.x + SLIP.width - 136, y: SLIP.y + 136, radius: 91 };
const PLACE_RING_BOTTOM = PLACE_RING.y + PLACE_RING.radius + 20;
const LOGO = { x: SLIP.x, y: SLIP_BOTTOM + 20, size: 120 };
/** Rather an image without logo than a dialog that keeps the user waiting. */
const LOGO_TIMEOUT_MS = 1000;

export const WRAP_LOGO_LOADER = new InjectionToken<() => Promise<CanvasImageSource>>(
  'WRAP_LOGO_LOADER',
  { providedIn: 'root', factory: () => loadLogo }
);

async function loadLogo(): Promise<CanvasImageSource> {
  const logo = new Image();
  // rather no logo than one that forbids to export the canvas
  logo.crossOrigin = 'anonymous';
  logo.src = 'assets/pics/favicon.png';
  await logo.decode();
  return logo;
}

/** Layout of the small entries below the first three of a ranking. */
const COLUMN_GAP = 40;
const PLACE_WIDTH = 55;
const NAME_GAP = 20;

/** Turns a slide into an image that can be copied, saved or handed to the share sheet of the operating system. */
@Injectable({ providedIn: 'root' })
export class WrapShareService {
  private readonly loadLogo = inject(WRAP_LOGO_LOADER);
  // requested early, so that it is usually there before anyone shares
  private readonly logo = this.preloadLogo();

  /** @param sharedBy name printed on the image, so that everyone knows who it comes from */
  async createImage(slide: WrapSlide, year: number, sharedBy: string | undefined): Promise<File> {
    const timeout = new Promise<undefined>(resolve => setTimeout(resolve, LOGO_TIMEOUT_MS));
    const logo = await Promise.race([this.logo, timeout]);
    const canvas = this.render(slide, year, sharedBy, logo);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Image encoding failed'))), 'image/png')
    );
    return new File([blob], `besy-rueckblick-${year}-${slide.id}.png`, { type: 'image/png' });
  }

  canCopy(): boolean {
    return !!navigator.clipboard?.write && 'ClipboardItem' in globalThis;
  }

  /**
   * Puts the image itself on the clipboard. The share sheet of Windows copies a file instead, which chat programs
   * do not accept when pasting.
   */
  async copy(file: File): Promise<boolean> {
    try {
      await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
      return true;
    } catch {
      return false;
    }
  }

  save(file: File): void {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  canShare(file: File): boolean {
    return navigator.canShare?.({ files: [file] }) ?? false;
  }

  /** @returns whether the share sheet could be opened, even if the user then closed it */
  async share(file: File, year: number): Promise<boolean> {
    try {
      await navigator.share({ files: [file], title: `BeSy Rückblick ${year}` });
      return true;
    } catch (error) {
      // closed by the user, or still open from a previous click
      return ['AbortError', 'InvalidStateError'].includes((error as DOMException)?.name);
    }
  }

  render(
    slide: WrapSlide,
    year: number,
    sharedBy: string | undefined,
    logo?: CanvasImageSource
  ): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = BACKGROUNDS[slide.tone];
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    this.drawSlip(ctx, BACKGROUNDS[slide.tone]);

    const bottom = this.drawTexts(ctx, slide, sharedBy);
    const top = slide.myPlace ? Math.max(bottom, PLACE_RING_BOTTOM) : bottom;
    const area: Area = {
      left: LEFT,
      top: top + 30,
      width: CONTENT_WIDTH,
      bottom: SLIP_BOTTOM - 60,
    };
    if (slide.myPlace) this.drawPlace(ctx, slide.myPlace);
    if (slide.ranking) this.drawRanking(ctx, slide.ranking, LEFT, area.top, CONTENT_WIDTH);
    if (slide.bars) drawBars(ctx, slide.bars, area);
    if (slide.list) this.drawList(ctx, slide.list, LEFT, area.top + 10, CONTENT_WIDTH);
    if (slide.matrix) drawMatrix(ctx, slide.matrix, area);

    this.drawFooter(ctx, slide.tone, year, sharedBy, logo);
    return canvas;
  }

  private async preloadLogo(): Promise<CanvasImageSource | undefined> {
    try {
      return await this.loadLogo();
    } catch {
      return undefined;
    }
  }

  private drawSlip(ctx: CanvasRenderingContext2D, background: string): void {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(SLIP.x, SLIP.y, SLIP.width, SLIP.height);
    ctx.fillStyle = background;
    for (let x = SLIP.x + 18; x < SLIP.x + SLIP.width; x += 36) {
      for (const y of [SLIP.y, SLIP.y + SLIP.height]) {
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }

  /** @returns the lower edge of the texts */
  private drawTexts(
    ctx: CanvasRenderingContext2D,
    slide: WrapSlide,
    sharedBy: string | undefined
  ): number {
    // a single number would look lost at the top of the slip
    const single = !slide.bars && !slide.list && !slide.ranking && !slide.matrix;
    const blocks = this.textBlocks(slide, sharedBy, single);
    const limit = this.textLimit(slide);
    const widthAt = (y: number) =>
      slide.myPlace && y < PLACE_RING_BOTTOM
        ? PLACE_RING.x - PLACE_RING.radius - 30 - LEFT
        : CONTENT_WIDTH;

    // long texts move up first and get smaller if that is not enough
    let layout!: ReturnType<typeof layoutText>;
    search: for (const scale of [1, 0.9, 0.8, 0.7, 0.6]) {
      const scaled = blocks.map(block => ({
        ...block,
        size: Math.max(Math.min(block.size, 30), block.size * scale),
        gap: block.gap * scale,
      }));
      for (const top of single ? [400, 300, 200, 130] : [130]) {
        layout = layoutText(ctx, scaled, SLIP.y + top, widthAt);
        if (layout.bottom <= limit) break search;
      }
    }

    const lines = layout.lines.filter(line => line.y <= limit);
    ctx.textAlign = 'left';
    for (const { text, font, color, y } of lines) {
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.fillText(text, LEFT, y);
    }
    return Math.min(layout.bottom, limit);
  }

  private textBlocks(slide: WrapSlide, sharedBy: string | undefined, single: boolean): TextBlock[] {
    const block = { color: INK, weight: 400, gap: 0 };
    // the own place next to the title takes away some of its width
    const titleLines = slide.myPlace && !single ? 3 : 2;
    const blocks: TextBlock[] = [
      { ...block, text: slide.title, size: single ? 54 : 46, maxLines: titleLines },
    ];
    const value = slide.value ? formatWrapValue(slide.value) : slide.headline;
    if (value) {
      const size = single ? 150 : 112;
      blocks.push({ ...block, text: value, size, weight: 700, gap: size, maxLines: 3 });
    }
    if (slide.compare) {
      blocks.push({ ...block, text: slide.compare, size: 32, color: MUTED, gap: 36, maxLines: 1 });
    }
    for (const line of slide.lines) {
      // the image is read by others, so it must not address them as the sender
      const text = sharedBy ? line.replace(/^Du bist/, `${sharedBy} ist`) : line;
      blocks.push({ ...block, text, size: 44, gap: 60, maxLines: 2 });
    }
    return blocks;
  }

  /** Lowest edge of the texts that leaves enough space for what is drawn below them. */
  private textLimit(slide: WrapSlide): number {
    if (slide.ranking) return SLIP.y + 460;
    if (slide.matrix) return SLIP.y + 560;
    if (slide.bars) return SLIP.y + 650;
    if (slide.list) return SLIP.y + 600;
    return SLIP_BOTTOM - 50;
  }

  private drawPlace(ctx: CanvasRenderingContext2D, place: number): void {
    ctx.save();
    ctx.translate(PLACE_RING.x, PLACE_RING.y);
    ctx.rotate(-0.12);
    this.drawRing(ctx, PLACE_RING.radius, 9);
    ctx.font = fontOf(30, 700);
    ctx.fillText('Platz', 0, -38);
    shrinkToFit(ctx, [String(place)], 130, 110);
    fillTextMiddle(ctx, String(place), 0, 14);
    ctx.restore();
  }

  private drawFooter(
    ctx: CanvasRenderingContext2D,
    tone: WrapTone,
    year: number,
    sharedBy: string | undefined,
    logo: CanvasImageSource | undefined
  ): void {
    let x = WIDTH / 2;
    let width = SLIP.width;
    ctx.textAlign = 'center';
    if (logo) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(LOGO.x, LOGO.y, LOGO.size, LOGO.size, 24);
      ctx.fill();
      ctx.drawImage(logo, LOGO.x, LOGO.y, LOGO.size, LOGO.size);
      x = LOGO.x + LOGO.size + 30;
      width = SLIP.x + SLIP.width - x;
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = tone === 'sand' || tone === 'sky' ? INK : '#ffffff';
    ctx.font = fontOf(38, 400);
    ctx.fillText(`BeSy Rückblick ${year}`, x, HEIGHT - (sharedBy ? 92 : 65));
    if (sharedBy) {
      const text = `Geteilt von ${sharedBy}`;
      shrinkToFit(ctx, [text], width, 42);
      ctx.fillText(fit(ctx, text, width), x, HEIGHT - 38);
    }
  }

  private drawRanking(
    ctx: CanvasRenderingContext2D,
    ranking: WrapRankingRow[],
    left: number,
    y: number,
    width: number
  ): void {
    for (const row of ranking.slice(0, 3)) {
      this.drawStamp(ctx, row.place, left + 52, y + 62);
      const textLeft = left + 140;
      ctx.fillStyle = row.me ? RED : INK;
      shrinkToFit(ctx, [row.name], width - 140, 52);
      ctx.fillText(fit(ctx, row.name, width - 140), textLeft, y + 55);
      ctx.fillStyle = INK;
      ctx.font = fontOf(42, 400);
      ctx.fillText(fit(ctx, row.value, width - 140), textLeft, y + 106);
      y += 140;
    }

    this.drawRest(ctx, ranking.slice(3), left, y + 20, width);
  }

  private drawRest(
    ctx: CanvasRenderingContext2D,
    rest: WrapRankingRow[],
    left: number,
    top: number,
    width: number
  ): void {
    const { size, columns } = this.restLayout(ctx, rest, top, width);
    const rowHeight = size * 1.5;
    const rows = this.restRows(top, rowHeight);
    const all = rest.length <= rows * columns;
    // the last row is kept free for the hint unless everything fits
    const shown = all ? [...rest] : rest.slice(0, (rows - 1) * columns);
    const me = rest.find(row => row.me);
    if (me && !shown.includes(me)) shown[shown.length - 1] = me;

    const perColumn = Math.max(1, Math.ceil(shown.length / columns));
    const columnWidth = (width - (columns - 1) * COLUMN_GAP) / columns;
    shown.forEach((row, i) => {
      const x = left + Math.floor(i / perColumn) * (columnWidth + COLUMN_GAP);
      const baseline = top + size + (i % perColumn) * rowHeight;
      ctx.fillStyle = row.me ? RED : INK;
      ctx.font = fontOf(size, row.me ? 700 : 400);
      const value = fit(ctx, row.value, columnWidth * 0.5);
      ctx.textAlign = 'right';
      ctx.fillText(value, x + columnWidth, baseline);
      const valueWidth = ctx.measureText(value).width;
      ctx.textAlign = 'left';
      ctx.fillText(`${row.place}.`, x, baseline);
      const nameWidth = columnWidth - valueWidth - PLACE_WIDTH - NAME_GAP;
      ctx.fillText(fit(ctx, row.name, nameWidth), x + PLACE_WIDTH, baseline);
    });
    ctx.fillStyle = INK;
    if (!all) {
      ctx.font = fontOf(size, 400);
      const hint = `und ${rest.length - shown.length} weitere`;
      ctx.fillText(hint, left, top + size + (rows - 1) * rowHeight);
    }
  }

  /** One column if everything fits, otherwise two, but only if no name has to be cut off for that. */
  private restLayout(
    ctx: CanvasRenderingContext2D,
    rest: WrapRankingRow[],
    top: number,
    width: number
  ): { size: number; columns: number } {
    const sizes = [28, 26, 24, 22];
    const single = sizes.find(size => rest.length <= this.restRows(top, size * 1.5));
    if (single) return { size: single, columns: 1 };
    const columnWidth = (width - COLUMN_GAP) / 2;
    const readable = sizes.filter(size => {
      ctx.font = fontOf(size, 700);
      return rest.every(
        row =>
          ctx.measureText(row.name).width + ctx.measureText(row.value).width <=
          columnWidth - PLACE_WIDTH - NAME_GAP
      );
    });
    if (readable.length === 0) return { size: 24, columns: 1 };
    const fitting = readable.find(size => rest.length <= this.restRows(top, size * 1.5) * 2);
    return { size: fitting ?? readable[readable.length - 1], columns: 2 };
  }

  private restRows(top: number, rowHeight: number): number {
    return Math.max(2, Math.floor((SLIP.y + SLIP.height - 45 - top) / rowHeight));
  }

  private drawStamp(ctx: CanvasRenderingContext2D, place: number, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.12);
    this.drawRing(ctx, 50, 7);
    ctx.font = fontOf(place > 9 ? 46 : 60, 700);
    ctx.fillText(String(place), 0, 21);
    ctx.restore();
  }

  private drawRing(ctx: CanvasRenderingContext2D, radius: number, lineWidth: number): void {
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.textAlign = 'center';
  }

  private drawList(
    ctx: CanvasRenderingContext2D,
    list: WrapListRow[],
    left: number,
    y: number,
    width: number
  ): void {
    const bottom = SLIP.y + SLIP.height - 60;
    ctx.fillStyle = INK;
    for (const row of list) {
      if (y + 60 > bottom) return;
      ctx.font = fontOf(36, 700);
      const value = fit(ctx, row.value, width * 0.55);
      const valueWidth = ctx.measureText(value).width;
      ctx.textAlign = 'right';
      ctx.fillText(value, left + width, y + 40);
      ctx.textAlign = 'left';
      ctx.font = fontOf(36, 400);
      ctx.fillText(fit(ctx, row.name, width - valueWidth - 30), left, y + 40);
      y += 78;
    }
  }
}
