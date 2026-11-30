import { Injectable } from '@angular/core';
import { formatWrapValue } from '../components/wrap/wrap-format';
import { WrapListRow, WrapRankingRow, WrapSlide, WrapTone } from '../components/wrap/wrap-slides';

export type WrapShareResult = 'shared' | 'downloaded' | 'cancelled';

const WIDTH = 1080;
const HEIGHT = 1350;
const SLIP = { x: 90, y: 110, width: 900, height: 1080 };
const PADDING = 80;
const FONT = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif';
const INK = '#0d1d38';
const RED = '#b6163d';
const BACKGROUNDS: Record<WrapTone, string> = {
  navy: '#193058',
  red: '#b6163d',
  sky: '#00aadc',
  sand: '#d5d5d5',
};

/** Turns a slide into an image and hands it to the share sheet of the operating system. */
@Injectable({ providedIn: 'root' })
export class WrapShareService {
  /** @param sharedBy name printed on the image, so that everyone knows who it comes from */
  async share(
    slide: WrapSlide,
    year: number,
    sharedBy: string | undefined
  ): Promise<WrapShareResult> {
    const file = await this.toFile(slide, year, sharedBy);
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `BeSy Rückblick ${year}` });
        return 'shared';
      } catch (error) {
        // closed by the user, or still open from a previous click
        const name = (error as DOMException)?.name;
        if (name === 'AbortError' || name === 'InvalidStateError') return 'cancelled';
      }
    }
    this.download(file);
    return 'downloaded';
  }

  render(slide: WrapSlide, year: number, sharedBy: string | undefined): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = BACKGROUNDS[slide.tone];
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    this.drawSlip(ctx, BACKGROUNDS[slide.tone]);

    const left = SLIP.x + PADDING;
    const width = SLIP.width - 2 * PADDING;
    ctx.fillStyle = INK;
    // a single number would look lost at the top of the slip
    const single = !slide.bars && !slide.list && !slide.ranking;
    const top = SLIP.y + (single ? 400 : 130);
    let y = this.drawText(ctx, slide.title, left, top, width, single ? 54 : 46, 2, 400);
    const value = slide.value ? formatWrapValue(slide.value) : slide.headline;
    if (value) {
      const size = single ? 150 : 112;
      y = this.drawText(ctx, value, left, y + size, width, size, 3, 700);
    }
    for (const ownLine of slide.lines) {
      // the image is read by others, so it must not address them as the sender
      const line = sharedBy ? ownLine.replace(/^Du bist/, `${sharedBy} ist`) : ownLine;
      y = this.drawText(ctx, line, left, y + 60, width, 44, 2, 400);
    }
    if (slide.ranking) this.drawRanking(ctx, slide.ranking, left, y + 30, width);
    if (slide.bars) this.drawBars(ctx, slide, left, width);
    if (slide.list) this.drawList(ctx, slide.list, left, y + 40, width);

    ctx.textAlign = 'center';
    ctx.fillStyle = slide.tone === 'sand' || slide.tone === 'sky' ? INK : '#ffffff';
    ctx.font = `400 38px ${FONT}`;
    ctx.fillText(`BeSy Rückblick ${year}`, WIDTH / 2, HEIGHT - (sharedBy ? 92 : 65));
    if (sharedBy) {
      ctx.font = `700 42px ${FONT}`;
      ctx.fillText(this.fit(ctx, `Geteilt von ${sharedBy}`, SLIP.width), WIDTH / 2, HEIGHT - 38);
    }
    return canvas;
  }

  private async toFile(
    slide: WrapSlide,
    year: number,
    sharedBy: string | undefined
  ): Promise<File> {
    const canvas = this.render(slide, year, sharedBy);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Image encoding failed'))), 'image/png')
    );
    return new File([blob], `besy-rueckblick-${year}-${slide.id}.png`, { type: 'image/png' });
  }

  private download(file: File): void {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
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
      this.shrinkToFit(ctx, row.name, width - 140, 52);
      ctx.fillText(this.fit(ctx, row.name, width - 140), textLeft, y + 55);
      ctx.fillStyle = INK;
      ctx.font = `400 42px ${FONT}`;
      ctx.fillText(this.fit(ctx, row.value, width - 140), textLeft, y + 106);
      y += 140;
    }

    const rest = ranking.slice(3);
    const rowHeight = 42;
    const rows = Math.floor((SLIP.y + SLIP.height - 50 - (y + 20)) / rowHeight);
    // the last row is kept free for the hint unless everything fits
    const shown = rest.length <= rows * 2 ? rest : rest.slice(0, (rows - 1) * 2);
    const perColumn = Math.max(1, Math.ceil(shown.length / 2));
    const single = shown.length <= rows;
    const columnWidth = single ? width : (width - 40) / 2;
    shown.forEach((row, i) => {
      const column = single ? 0 : Math.floor(i / perColumn);
      const line = single ? i : i % perColumn;
      const x = left + column * (columnWidth + 40);
      const baseline = y + 50 + line * rowHeight;
      ctx.fillStyle = row.me ? RED : INK;
      ctx.font = `${row.me ? 700 : 400} 28px ${FONT}`;
      const value = this.fit(ctx, row.value, columnWidth * 0.5);
      ctx.textAlign = 'right';
      ctx.fillText(value, x + columnWidth, baseline);
      const valueWidth = ctx.measureText(value).width;
      ctx.textAlign = 'left';
      ctx.fillText(`${row.place}.`, x, baseline);
      ctx.fillText(this.fit(ctx, row.name, columnWidth - valueWidth - 75), x + 55, baseline);
    });
    ctx.fillStyle = INK;
    if (shown.length < rest.length) {
      ctx.font = `400 28px ${FONT}`;
      ctx.fillText(
        `und ${rest.length - shown.length} weitere`,
        left,
        y + 50 + (rows - 1) * rowHeight
      );
    }
  }

  private drawStamp(ctx: CanvasRenderingContext2D, place: number, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.12);
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 ${place > 9 ? 46 : 60}px ${FONT}`;
    ctx.fillText(String(place), 0, 21);
    ctx.restore();
  }

  private drawBars(
    ctx: CanvasRenderingContext2D,
    slide: WrapSlide,
    left: number,
    width: number
  ): void {
    const bars = slide.bars ?? [];
    const max = Math.max(...bars.map(b => b.value), 1);
    const step = width / bars.length;
    const base = SLIP.y + SLIP.height - 130;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `400 32px ${FONT}`;
    bars.forEach((bar, i) => {
      const height = Math.max((bar.value / max) * 420, 4);
      ctx.fillStyle = bar.highlight ? RED : '#b2bbca';
      ctx.fillRect(left + i * step + step * 0.15, base - height, step * 0.7, height);
      ctx.fillStyle = INK;
      ctx.fillText(bar.label, left + (i + 0.5) * step, base + 48);
    });
    ctx.restore();
  }

  private drawList(
    ctx: CanvasRenderingContext2D,
    list: WrapListRow[],
    left: number,
    y: number,
    width: number
  ): void {
    const bottom = SLIP.y + SLIP.height - 60;
    for (const row of list) {
      if (y + 60 > bottom) return;
      ctx.font = `700 36px ${FONT}`;
      const value = this.fit(ctx, row.value, width * 0.55);
      const valueWidth = ctx.measureText(value).width;
      ctx.textAlign = 'right';
      ctx.fillText(value, left + width, y + 40);
      ctx.textAlign = 'left';
      ctx.font = `400 36px ${FONT}`;
      ctx.fillText(this.fit(ctx, row.name, width - valueWidth - 30), left, y + 40);
      y += 78;
    }
  }

  /**
   * Draws wrapped text and returns the lower edge of its last line.
   * Long words shrink the font, text beyond the last line is cut off.
   */
  private drawText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    width: number,
    size: number,
    maxLines: number,
    weight: number
  ): number {
    const words = text.split(/\s+/);
    ctx.textAlign = 'left';
    ctx.font = `${weight} ${size}px ${FONT}`;
    while (size > 36 && words.some(word => ctx.measureText(word).width > width)) {
      size -= 4;
      ctx.font = `${weight} ${size}px ${FONT}`;
    }
    const lines: string[] = [];
    for (const word of words) {
      const extended = `${lines.at(-1)} ${word}`;
      if (lines.length > 0 && ctx.measureText(extended).width <= width) {
        lines[lines.length - 1] = extended;
      } else {
        lines.push(word);
      }
    }
    if (lines.length > maxLines) {
      lines.splice(maxLines - 1, lines.length, lines.slice(maxLines - 1).join(' '));
    }
    lines.forEach((line, i) => {
      if (i > 0) y += size * 1.1;
      ctx.fillText(this.fit(ctx, line, width), x, y);
    });
    return y + size * 0.3;
  }

  private shrinkToFit(
    ctx: CanvasRenderingContext2D,
    text: string,
    width: number,
    size: number
  ): void {
    do {
      ctx.font = `700 ${size}px ${FONT}`;
      size -= 2;
    } while (size >= 28 && ctx.measureText(text).width > width);
  }

  private fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
    if (ctx.measureText(text).width <= width) return text;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > width) text = text.slice(0, -1);
    return `${text.trimEnd()}…`;
  }
}
