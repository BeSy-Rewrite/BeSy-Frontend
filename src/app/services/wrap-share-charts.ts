import { formatNumber } from '../components/wrap/wrap-format';
import { WrapBar, WrapMatrix, WrapMatrixRow } from '../components/wrap/wrap-slides';
import {
  Area,
  fillTextMiddle,
  fillTextUpwards,
  fit,
  fontOf,
  INK,
  RED,
  shrinkToFit,
  SLIP,
} from './wrap-share-canvas';

const PALE = '#b2bbca';
const MAX_BAR_HEIGHT = 420;
const BAR_LABEL_HEIGHT = 70;
/** More columns than this are drawn closer to the edge of the slip. */
const MANY_COLUMNS = 12;

const CELL_COLORS = { zero: '#f5f7fa', low: [251, 233, 237], high: [182, 22, 61] };
const MIN_ROW_HEIGHT = 30;
const MAX_ROW_HEIGHT = 130;
const MAX_HEADER_HEIGHT = 190;

export function drawBars(ctx: CanvasRenderingContext2D, bars: WrapBar[], area: Area): void {
  const { left, width } = widen(area, bars.length);
  const step = width / bars.length;
  const base = area.bottom - BAR_LABEL_HEIGHT;
  const max = Math.max(...bars.map(b => b.value), 1);
  const values = bars.map(b => (b.value ? formatNumber(b.value) : ''));

  ctx.save();
  let { size, widest } = shrinkToFit(ctx, values, step - 6, 34, { weight: 400, min: 22 });
  const upwards = widest > step - 6;
  if (upwards) {
    const largest = Math.min(34, step * 0.8);
    ({ size, widest } = shrinkToFit(ctx, values, 150, largest, { weight: 400, min: 22 }));
  }
  const space = base - area.top - (upwards ? widest : size) - 14;
  const maxHeight = Math.min(MAX_BAR_HEIGHT, space);
  ctx.textAlign = 'center';
  bars.forEach((bar, i) => {
    const height = Math.max((bar.value / max) * maxHeight, 4);
    const center = left + (i + 0.5) * step;
    ctx.fillStyle = bar.highlight ? RED : PALE;
    ctx.fillRect(center - step * 0.35, base - height, step * 0.7, height);
    ctx.fillStyle = bar.highlight ? RED : INK;
    if (upwards) fillTextUpwards(ctx, values[i], center, base - height - 10);
    else ctx.fillText(values[i], center, base - height - 10);
  });

  // some bars have no label to leave space for the others
  const labels = bars.map(b => b.label);
  const spacing = Math.floor(bars.length / Math.max(1, labels.filter(label => label).length));
  const labelWidth = Math.min(step * spacing - 4, step + 2 * (left - SLIP.x) - 40);
  ctx.fillStyle = INK;
  shrinkToFit(ctx, labels, labelWidth, 32, { weight: 400, min: 18 });
  labels.forEach((label, i) =>
    ctx.fillText(fit(ctx, label, labelWidth), left + (i + 0.5) * step, base + 48)
  );
  ctx.restore();
}

/** Draws a heat map. Rows that do not fit are counted below it, except for the own one. */
export function drawMatrix(ctx: CanvasRenderingContext2D, matrix: WrapMatrix, area: Area): void {
  const { columns, rows } = matrix;
  if (columns.length === 0 || rows.length === 0) return;
  const { left, width } = widen(area, columns.length);
  ctx.save();
  ctx.textAlign = 'left';

  const names = rows.map(row => row.label);
  const maxLabelWidth = width * (columns.length > MANY_COLUMNS ? 0.25 : 0.4);
  const label = shrinkToFit(ctx, names, maxLabelWidth, 30, { min: 22 });
  const gridLeft = left + Math.min(label.widest, maxLabelWidth) + 14;
  const cellWidth = (left + width - gridLeft) / columns.length;

  const header = shrinkToFit(ctx, columns, cellWidth - 4, 26, { weight: 400, min: 20 });
  const upwards = header.widest > cellWidth - 4;
  if (upwards) header.size = Math.min(26, cellWidth * 0.8);
  ctx.font = fontOf(header.size, 400);
  const headers = columns.map(column => fit(ctx, column, upwards ? MAX_HEADER_HEIGHT : cellWidth));
  const headerHeight = upwards
    ? Math.max(...headers.map(text => ctx.measureText(text).width)) + 12
    : header.size + 8;
  const gridTop = area.top + headerHeight;
  const space = area.bottom - gridTop;
  const shown = visibleRows(rows, Math.max(2, Math.floor(space / MIN_ROW_HEIGHT)));
  const hidden = rows.length - shown.length;
  const rowHeight = Math.min(MAX_ROW_HEIGHT, space / (shown.length + (hidden > 0 ? 1 : 0)));

  ctx.fillStyle = INK;
  headers.forEach((text, i) => {
    const center = gridLeft + (i + 0.5) * cellWidth;
    ctx.textAlign = 'center';
    if (upwards) fillTextUpwards(ctx, text, center, gridTop - 8);
    else ctx.fillText(text, center, gridTop - 10);
  });

  const max = Math.max(...rows.flatMap(row => row.cells), 1);
  const numbers = shown.flatMap(row => row.cells.map(formatNumber));
  const largest = Math.min(34, rowHeight * 0.6);
  const flat = shrinkToFit(ctx, numbers, cellWidth - 10, largest, { weight: 400, min: 18 });
  // narrow cells leave more space for upright numbers
  const steep = flat.widest > cellWidth - 6 && cellWidth >= 24 && rowHeight >= flat.widest + 10;
  if (steep) {
    shrinkToFit(ctx, numbers, rowHeight - 10, Math.min(largest, cellWidth - 6), {
      weight: 400,
      min: 18,
    });
  }
  const numberFont = ctx.font;
  shown.forEach((row, r) => {
    const top = gridTop + r * rowHeight;
    const middle = top + rowHeight / 2 - 1;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.me ? RED : INK;
    ctx.font = fontOf(label.size, row.me ? 700 : 400);
    fillTextMiddle(ctx, fit(ctx, row.label, maxLabelWidth), left, middle);

    ctx.textAlign = 'center';
    ctx.font = numberFont;
    row.cells.slice(0, columns.length).forEach((value, c) => {
      const cellLeft = gridLeft + c * cellWidth;
      const heat = value / max;
      ctx.fillStyle = cellColor(heat);
      ctx.fillRect(cellLeft, top, cellWidth - 2, rowHeight - 2);
      const text = formatNumber(value);
      const textWidth = ctx.measureText(text).width;
      if (!steep && textWidth > cellWidth - 6) return;
      // white and ink contrast equally well with the color in between
      ctx.fillStyle = heat > 0.7 ? '#ffffff' : value ? INK : PALE;
      const center = cellLeft + cellWidth / 2 - 1;
      if (steep) fillTextUpwards(ctx, text, center, middle + textWidth / 2);
      else fillTextMiddle(ctx, text, center, middle);
    });
  });

  if (hidden > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = fontOf(label.size, 400);
    const middle = gridTop + (shown.length + 0.5) * rowHeight;
    fillTextMiddle(ctx, `und ${hidden} weitere`, left, middle);
  }
  ctx.restore();
}

/** The first rows and the own one. One line is kept free for the hint unless everything fits. */
function visibleRows(rows: WrapMatrixRow[], lines: number): WrapMatrixRow[] {
  if (rows.length <= lines) return rows;
  const shown = rows.slice(0, lines - 1);
  const own = rows.find(row => row.me);
  if (own && !shown.includes(own)) shown[shown.length - 1] = own;
  return shown;
}

function cellColor(heat: number): string {
  if (heat <= 0) return CELL_COLORS.zero;
  const { low, high } = CELL_COLORS;
  const [r, g, b] = low.map((from, i) => Math.round(from + (high[i] - from) * heat));
  return `rgb(${r}, ${g}, ${b})`;
}

function widen({ left, width }: Area, columns: number): { left: number; width: number } {
  return columns > MANY_COLUMNS ? { left: left - 40, width: width + 80 } : { left, width };
}
