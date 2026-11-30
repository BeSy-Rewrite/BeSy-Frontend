import { Injectable } from '@angular/core';
import { formatWrapValue } from '../components/wrap/wrap-format';
import { WrapListRow, WrapSlide, WrapTone } from '../components/wrap/wrap-slides';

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
  async share(slide: WrapSlide, year: number): Promise<WrapShareResult> {
    const file = await this.toFile(slide, year);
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

  render(slide: WrapSlide, year: number): HTMLCanvasElement {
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
    const single = !slide.bars && !slide.list && !slide.place;
    const top = SLIP.y + (single ? 400 : 130);
    let y = this.drawText(ctx, slide.title, left, top, width, single ? 54 : 46, 2, 400);
    const value = slide.value ? formatWrapValue(slide.value) : slide.headline;
    if (value) {
      const size = single ? 150 : 112;
      y = this.drawText(ctx, value, left, y + size, width, size, 3, 700);
    }
    if (slide.place) y = this.drawPlace(ctx, slide.place.place, y);
    for (const line of slide.lines) y = this.drawText(ctx, line, left, y + 60, width, 44, 2, 400);
    if (slide.bars) this.drawBars(ctx, slide, left, width);
    if (slide.list) this.drawList(ctx, slide.list, left, y + 40, width);

    ctx.textAlign = 'center';
    ctx.fillStyle = slide.tone === 'sand' || slide.tone === 'sky' ? INK : '#ffffff';
    ctx.font = `400 38px ${FONT}`;
    ctx.fillText(`BeSy Rückblick ${year}`, WIDTH / 2, HEIGHT - 65);
    return canvas;
  }

  private async toFile(slide: WrapSlide, year: number): Promise<File> {
    const canvas = this.render(slide, year);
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

  private drawPlace(ctx: CanvasRenderingContext2D, place: number, y: number): number {
    ctx.save();
    ctx.translate(WIDTH / 2, y + 290);
    ctx.rotate(-0.12);
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 230, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `400 64px ${FONT}`;
    ctx.fillText('Platz', 0, -90);
    ctx.font = `700 ${place > 99 ? 160 : 230}px ${FONT}`;
    ctx.fillText(String(place), 0, 120);
    ctx.restore();
    return y + 580;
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

  private fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
    if (ctx.measureText(text).width <= width) return text;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > width) text = text.slice(0, -1);
    return `${text.trimEnd()}…`;
  }
}
