export const WIDTH = 1080;
export const HEIGHT = 1350;
export const SLIP = { x: 90, y: 110, width: 900, height: 1080 };
export const SLIP_BOTTOM = SLIP.y + SLIP.height;
export const PADDING = 80;
const FONT = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif';
export const INK = '#0d1d38';
export const MUTED = '#485c7d';
export const RED = '#b6163d';

export function fontOf(size: number, weight: number): string {
  return `${weight} ${size}px ${FONT}`;
}

/** Part of the slip that can be drawn on. */
export interface Area {
  left: number;
  top: number;
  width: number;
  bottom: number;
}

/** Wrapped text, placed below the previous one. */
export interface TextBlock {
  text: string;
  size: number;
  weight: number;
  color: string;
  /** Distance from the previous block to the first baseline. */
  gap: number;
  maxLines: number;
}

export interface TextLine {
  text: string;
  font: string;
  color: string;
  y: number;
}

/**
 * Breaks the blocks into lines without drawing them yet.
 * Long words shrink the font, text beyond the last line of a block is cut off.
 * @param widthAt space available to a line whose upper edge is at the given height
 * @returns the lines and the lower edge of the last one
 */
export function layoutText(
  ctx: CanvasRenderingContext2D,
  blocks: TextBlock[],
  top: number,
  widthAt: (y: number) => number
): { lines: TextLine[]; bottom: number } {
  const lines: TextLine[] = [];
  let bottom = top;
  for (const { text, size: maxSize, weight, color, gap, maxLines } of blocks) {
    let y = bottom + gap;
    const words = text.split(/\s+/).filter(word => word);
    // a text that must not wrap is made smaller before it is cut off
    const [unbreakable, minSize] = maxLines === 1 ? [[text], 24] : [words, 36];
    let size = maxSize;
    let font = fontOf(size, weight);
    ctx.font = font;
    const narrowest = widthAt(y - size);
    while (size > minSize && unbreakable.some(word => ctx.measureText(word).width > narrowest)) {
      size = Math.max(minSize, size - 4);
      font = fontOf(size, weight);
      ctx.font = font;
    }
    for (let i = 0; i < maxLines && words.length > 0; i++) {
      if (i > 0) y += size * 1.1;
      const width = widthAt(y - size);
      let line = words.shift()!;
      while (
        words.length > 0 &&
        (i === maxLines - 1 || ctx.measureText(`${line} ${words[0]}`).width <= width)
      ) {
        line += ` ${words.shift()}`;
      }
      lines.push({ text: fit(ctx, line, width), font, color, y });
    }
    bottom = y + size * 0.3;
  }
  return { lines, bottom };
}

/** Sets the largest font up to the given size that shows all texts completely, if there is one. */
export function shrinkToFit(
  ctx: CanvasRenderingContext2D,
  texts: string[],
  width: number,
  size: number,
  { weight = 700, min = 28 } = {}
): { size: number; widest: number } {
  for (; ; size = Math.max(min, size - 2)) {
    ctx.font = fontOf(size, weight);
    const widest = Math.max(0, ...texts.map(text => ctx.measureText(text).width));
    if (widest <= width || size <= min) return { size, widest };
  }
}

export function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  while (text.length > 1 && ctx.measureText(`${text}…`).width > width) text = text.slice(0, -1);
  return `${text.trimEnd()}…`;
}

/** Writes upwards, starting at the given point. */
export function fillTextUpwards(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'left';
  fillTextMiddle(ctx, text, 0, 0);
  ctx.restore();
}

/** Centers the letters vertically. The baseline "middle" would leave digits too high. */
export function fillTextMiddle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number
): void {
  ctx.fillText(text, x, y + ctx.measureText('0').actualBoundingBoxAscent / 2);
}
