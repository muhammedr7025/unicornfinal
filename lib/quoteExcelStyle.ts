// ============================================================
// Styling helpers for the quote Excel export
// ============================================================
// Presentation only — nothing here computes or changes a value. The route
// decides WHAT goes in each cell; these helpers decide how a title, section
// band, table header, label/value row or total row LOOKS, so every sheet in
// the workbook shares one visual language.

import type { Alignment, Border, Borders, Cell, Fill, Font, Row, Worksheet } from 'exceljs';

// Brand colours are sampled from public/unicorn-logo-print.png (ARGB).
export const XL = {
  navy: 'FF1B2A5E',      // title bar (a darker shade of the logo blue)
  blue: 'FF2B3F8A',      // logo blue — section bands, table headers
  red: 'FFB52B36',       // logo red — accent line under the title
  white: 'FFFFFFFF',
  ink: 'FF1F2937',       // body text
  muted: 'FF6B7280',     // secondary text, "—" placeholders
  line: 'FFD5DAE6',      // cell borders
  labelFill: 'FFF1F4FA', // label column of a label/value table
  zebra: 'FFEEF2FA',     // alternate table rows
  subFill: 'FFE9EDF7',   // subtitle lines under the title
  runFill: 'FFE4EAF8',   // running totals / subtotals
  totalFill: 'FFFFF2CC', // the headline figure of a sheet
  totalLine: 'FFBF9000',
  warnFill: 'FFFEF3C7',  // "rates changed" warnings
  warnInk: 'FF92400E',
} as const;

const FONT_NAME = 'Calibri';

export function font(opts: Partial<Font> = {}): Partial<Font> {
  return { name: FONT_NAME, size: 10.5, color: { argb: XL.ink }, ...opts };
}

export function fill(argb: string): Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb } };
}

const thin = (argb: string = XL.line): Partial<Border> => ({ style: 'thin', color: { argb } });

export const BOX: Partial<Borders> = { top: thin(), bottom: thin(), left: thin(), right: thin() };

const MIDDLE: Partial<Alignment> = { vertical: 'middle' };

/** Style every cell of `row` from column 1 to `span` (so fills and borders
 *  cover blank cells too), then merge them into one when `merge` is set. */
function band(ws: Worksheet, row: Row, span: number, style: (cell: Cell) => void, merge = true) {
  for (let c = 1; c <= span; c++) style(row.getCell(c));
  if (merge && span > 1) ws.mergeCells(row.number, 1, row.number, span);
}

/** Dark title bar across the top of a sheet, with the red brand line under it. */
export function addTitle(ws: Worksheet, text: string, span: number): Row {
  const row = ws.addRow([text]);
  row.height = 34;
  band(ws, row, span, (cell) => {
    cell.fill = fill(XL.navy);
    cell.font = font({ size: 16, bold: true, color: { argb: XL.white } });
    cell.alignment = { ...MIDDLE, horizontal: 'left', indent: 1 };
    cell.border = { bottom: { style: 'medium', color: { argb: XL.red } } };
  });
  return row;
}

/** Light context line under the title (quote number, customer, valve…). */
export function addSubtitle(ws: Worksheet, text: string, span: number): Row {
  const row = ws.addRow([text]);
  row.height = 20;
  band(ws, row, span, (cell) => {
    cell.fill = fill(XL.subFill);
    cell.font = font({ bold: true, color: { argb: XL.navy } });
    cell.alignment = { ...MIDDLE, horizontal: 'left', indent: 1 };
  });
  return row;
}

/** Blue band that starts a block. `values` fills the row left to right; the
 *  first `mergeSpan` columns are merged under the heading text and any
 *  remaining values (e.g. a "(₹)" unit over an amount column) stay in their
 *  own cells, right-aligned. */
export function addSection(ws: Worksheet, values: (string | null)[], span: number, mergeSpan = span): Row {
  const row = ws.addRow(values);
  row.height = 22;
  band(ws, row, span, (cell) => {
    cell.fill = fill(XL.blue);
    cell.font = font({ size: 11, bold: true, color: { argb: XL.white } });
    cell.alignment = { ...MIDDLE, horizontal: Number(cell.col) > mergeSpan ? 'right' : 'left', indent: 1 };
  }, false);
  if (mergeSpan > 1) ws.mergeCells(row.number, 1, row.number, mergeSpan);
  return row;
}

/** Column-heading row of a table. */
export function addTableHeader(ws: Worksheet, labels: string[], height = 30): Row {
  const row = ws.addRow(labels);
  row.height = height;
  band(ws, row, labels.length, (cell) => {
    cell.fill = fill(XL.blue);
    cell.font = font({ bold: true, color: { argb: XL.white } });
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { top: thin(XL.navy), bottom: thin(XL.navy), left: thin(XL.white), right: thin(XL.white) };
  }, false);
  return row;
}

export type ValueKind = 'normal' | 'subtotal' | 'grand';

/** How a label + value pair is emphasised:
 *  normal   — ordinary line
 *  subtotal — a running total (bold, tinted)
 *  grand    — the figure the reader is looking for (bold, gold) */
export function emphasis(kind: ValueKind): { labelFill: string; valueFill: string | null; bold: boolean; size: number; edge: Partial<Border> } {
  if (kind === 'grand') {
    return { labelFill: XL.totalFill, valueFill: XL.totalFill, bold: true, size: 12, edge: { style: 'medium', color: { argb: XL.totalLine } } };
  }
  if (kind === 'subtotal') {
    return { labelFill: XL.runFill, valueFill: XL.runFill, bold: true, size: 10.5, edge: thin() };
  }
  return { labelFill: XL.labelFill, valueFill: null, bold: false, size: 10.5, edge: thin() };
}

/** How many lines `text` needs in a cell `width` column-units wide.
 *  Excel only auto-sizes a row from its unmerged cells, so rows whose text
 *  sits in a merged cell need their height worked out here. The estimate
 *  leans towards too many lines rather than too few: an extra blank line
 *  is harmless, clipped text is not. */
function linesNeeded(text: string, width: number, size: number, bold: boolean): number {
  const charsPerLine = Math.max(1, Math.floor(width * (10.5 / size) * (bold ? 0.93 : 1) * 1.05));
  return text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
}

/** "Label | Value" row: tinted bold label in column A, value beside it.
 *  Numbers are right-aligned and shown with `numFmt`; text wraps.
 *  `valueSpan` stretches the value across that many columns (merged), which
 *  lets these rows share a sheet with a wider table: a right-aligned amount
 *  then lines up under the table's last column. The value itself always
 *  stays in column B. */
export function addLabelValue(
  ws: Worksheet,
  label: string,
  value: string | number | null,
  opts: { kind?: ValueKind; numFmt?: string; valueSpan?: number } = {},
): Row {
  const e = emphasis(opts.kind ?? 'normal');
  const span = opts.valueSpan ?? 1;
  const row = ws.addRow([label, value === '' ? null : value]);
  const border: Partial<Borders> = { top: e.edge, bottom: e.edge, left: thin(), right: thin() };

  const l = row.getCell(1);
  l.fill = fill(e.labelFill);
  l.font = font({ bold: true, size: e.size, color: { argb: opts.kind === 'grand' ? XL.ink : XL.navy } });
  l.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
  l.border = border;

  for (let c = 2; c <= 1 + span; c++) {
    const v = row.getCell(c);
    if (e.valueFill) v.fill = fill(e.valueFill);
    v.font = font({ bold: e.bold, size: e.size });
    v.border = border;
    if (typeof value === 'number') {
      v.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
      if (opts.numFmt) v.numFmt = opts.numFmt;
    } else {
      v.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
    }
  }
  if (span > 1) ws.mergeCells(row.number, 2, row.number, 1 + span);

  // Row height: tall enough for whichever of the label or value wraps most.
  const widthOf = (from: number, to: number) => {
    let w = 0;
    for (let c = from; c <= to; c++) w += ws.getColumn(c).width ?? 9;
    return w;
  };
  const labelLines = linesNeeded(label, widthOf(1, 1), e.size, true);
  const valueLines = typeof value === 'string' ? linesNeeded(value, widthOf(2, 1 + span), e.size, e.bold) : 1;
  const lines = Math.max(labelLines, valueLines);
  const minHeight = opts.kind === 'grand' ? 24 : 0;
  if (lines > 1 || minHeight > 0) row.height = Math.max(minHeight, Math.ceil(lines * e.size * 1.35 + 5));
  return row;
}

/** Apply the standard body-cell look to one table cell. */
export function styleBodyCell(cell: Cell, opts: { zebra?: boolean; bold?: boolean; align?: 'left' | 'center' | 'right'; wrap?: boolean; numFmt?: string } = {}) {
  if (opts.zebra) cell.fill = fill(XL.zebra);
  cell.border = BOX;
  const isPlaceholder = cell.value === '—';
  cell.font = font({ bold: opts.bold, color: { argb: isPlaceholder ? XL.muted : XL.ink } });
  const horizontal = isPlaceholder ? 'center' : (opts.align ?? (typeof cell.value === 'number' ? 'right' : 'left'));
  cell.alignment = { vertical: 'middle', horizontal, wrapText: opts.wrap, indent: horizontal === 'center' ? 0 : 1 };
  if (opts.numFmt && typeof cell.value === 'number') cell.numFmt = opts.numFmt;
}

/** Amber "attention" look for a warning cell or note. */
export function styleWarning(cell: Cell) {
  cell.fill = fill(XL.warnFill);
  cell.font = font({ bold: true, color: { argb: XL.warnInk } });
  cell.border = BOX;
  cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
}

/** Full-width note under a table (merged, wrapped, amber). */
export function addNote(ws: Worksheet, text: string, span: number, height = 32): Row {
  const row = ws.addRow([text]);
  row.height = height;
  band(ws, row, span, styleWarning);
  return row;
}

/** Sheet options shared by every sheet: no gridlines (the tables draw their
 *  own borders), a coloured tab, and printing that fits the page width.
 *  `onePage` also fits the height, for a sheet meant to print as one page. */
export function sheetOptions(opts: { tab: string; landscape?: boolean; onePage?: boolean; freeze?: { rows: number; cols?: number } }) {
  return {
    properties: { tabColor: { argb: opts.tab }, defaultRowHeight: 18 },
    views: [{
      showGridLines: false,
      ...(opts.freeze
        ? { state: 'frozen' as const, ySplit: opts.freeze.rows, xSplit: opts.freeze.cols ?? 0 }
        : {}),
    }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: opts.landscape ? ('landscape' as const) : ('portrait' as const),
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: opts.onePage ? 1 : 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
  };
}
