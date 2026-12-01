/**
 * Turns a PDF page's positioned text fragments into sentences to read aloud,
 * keeping track of where each sentence sits in the page's text layer so it
 * can be highlighted while it is spoken.
 *
 * Running headers, footers, page numbers and code listings are skipped, and
 * words hyphenated across line breaks are rejoined. This module is free of
 * pdf.js so it can be unit tested.
 */

/** A text item from pdf.js `getTextContent`. */
export type TextFragment = {
  str: string;
  /**
   * Index of the item's span in the page's text layer. pdf.js renders one span
   * per non-empty text item, in order; empty items have no span (-1).
   */
  span: number;
  x: number;
  /** Baseline, in PDF units (origin at the bottom of the page). */
  y: number;
  width: number;
  fontSize: number;
  hasEOL: boolean;
  /** Whether the item uses a monospace (code) font. */
  mono: boolean;
};

export type RawPage = {
  pageNumber: number;
  height: number;
  fragments: TextFragment[];
};

/**
 * A character range inside one text layer span of a PDF page, or inside one
 * text node of an EPUB page (see `domSentences`).
 */
export type SpanRange = { span: number; start: number; end: number };

export type Sentence = {
  id: string;
  page: number;
  /** Text to speak. */
  text: string;
  /** Where the sentence appears on the page, to highlight it. */
  ranges: SpanRange[];
};

/** A piece of line text, either copied from a span or inserted (span -1). */
export type Piece = { text: string; span: number; offset: number };

type Line = {
  pieces: Piece[];
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  monoRatio: number;
  page: number;
  pageHeight: number;
};

export const SPACE: Piece = { text: " ", span: -1, offset: 0 };

function lineText(pieces: Piece[]) {
  return pieces.map((piece) => piece.text).join("");
}

/** Groups a page's fragments into lines, keeping the PDF's reading order. */
export function buildLines(page: RawPage): Line[] {
  const lines: Line[] = [];
  let current: TextFragment[] = [];
  let lineY = 0;
  let lineSize = 0;

  const flush = () => {
    const line = makeLine(current, page);
    if (line) lines.push(line);
    current = [];
  };

  for (const item of page.fragments) {
    if (!item.str) {
      if (item.hasEOL) flush();
      continue;
    }

    if (current.length) {
      const last = current[current.length - 1];
      const tolerance = Math.max(lineSize, item.fontSize) * 0.5;
      const sameRow = Math.abs(item.y - lineY) <= tolerance;
      // A large jump back to the left on the same row means a new column.
      const jumpedBack = item.x < last.x - lineSize * 2;
      if (!sameRow || jumpedBack) flush();
    }

    if (!current.length) {
      lineY = item.y;
      lineSize = item.fontSize;
    }
    current.push(item);
    lineSize = Math.max(lineSize, item.fontSize);

    if (item.hasEOL) flush();
  }
  flush();

  return lines;
}

const CODE_LINE_RATIO = 0.6;
const CALLOUT = /^\s*\d{1,2}\s*$/;

function makeLine(items: TextFragment[], page: RawPage): Line | null {
  if (!items.length) return null;

  let chars = 0;
  let monoChars = 0;
  for (const item of items) {
    const count = item.str.replace(/\s/g, "").length;
    chars += count;
    if (item.mono) monoChars += count;
  }
  const monoRatio = chars ? monoChars / chars : 0;

  const pieces: Piece[] = [];
  let prev: TextFragment | null = null;
  for (const item of items) {
    // In prose, a lone monospace number is a code callout marker, not text.
    if (monoRatio < CODE_LINE_RATIO && item.mono && CALLOUT.test(item.str)) continue;
    const text = lineText(pieces);
    if (prev && text && !/\s$/.test(text) && !/^\s/.test(item.str)) {
      const gap = item.x - (prev.x + prev.width);
      if (gap > item.fontSize * 0.15) pieces.push(SPACE);
    }
    pieces.push({ text: item.str, span: item.span, offset: 0 });
    prev = item;
  }

  const text = lineText(pieces);
  if (!/[\p{L}\p{N}]/u.test(text)) return null;

  const first = items[0];
  const last = items[items.length - 1];
  const visible = items.filter((item) => item.str.trim());
  return {
    pieces,
    text,
    x: first.x,
    y: first.y,
    width: last.x + last.width - first.x,
    fontSize: Math.max(...(visible.length ? visible : items).map((i) => i.fontSize)),
    monoRatio,
    page: page.pageNumber,
    pageHeight: page.height,
  };
}

const ROMAN = /\b[ivxlcdm]{1,7}\b/gi;
const PAGE_NUMBER =
  /^(?:page\s*)?[-–—]?\s*(?:\d{1,4}|[ivxlcdm]{1,7})\s*[-–—]?(?:\s*(?:of|\/)\s*\d{1,4})?$/i;

function inMargin(line: Line) {
  const margin = line.pageHeight * 0.1;
  return line.y > line.pageHeight - margin || line.y < margin;
}

/** Margin text with numbers removed: "Introduction xxvii" -> "introduction". */
function furnitureKey(text: string) {
  return text
    .toLowerCase()
    .replace(/\d+/g, " ")
    .replace(ROMAN, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Removes page numbers and running headers or footers: margin lines that
 * repeat (ignoring numbers) in the margins of nearby pages.
 */
export function removePageFurniture(lines: Line[], neighborLines: Line[]): Line[] {
  const neighborKeys = new Set(
    neighborLines.filter(inMargin).map((line) => furnitureKey(line.text)),
  );
  neighborKeys.delete("");

  return lines.filter((line) => {
    if (!inMargin(line)) return true;
    if (PAGE_NUMBER.test(line.text.trim())) return false;
    return !neighborKeys.has(furnitureKey(line.text));
  });
}

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The font size used by the most characters: the body text size. */
function bodyFontSize(lines: Line[]) {
  const chars = new Map<number, number>();
  for (const line of lines) {
    const size = Math.round(line.fontSize * 2) / 2;
    chars.set(size, (chars.get(size) ?? 0) + line.text.length);
  }
  let best = 0;
  let bestCount = -1;
  for (const [size, count] of chars) {
    if (count > bestCount) {
      best = size;
      bestCount = count;
    }
  }
  return best;
}

const ENDS_SENTENCE = /[.!?:;]["'”’)\]]*$/;
const STARTS_LOWER = /^["'“‘(\[]*\p{Ll}/u;
const ENDS_HYPHEN = /\p{L}-$/u;

/** Joins lines into blocks (paragraphs and headings) of pieces. */
function buildBlocks(lines: Line[]): Piece[][] {
  const bodySize = bodyFontSize(lines);
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1];
    const b = lines[i];
    if (a.y > b.y && Math.abs(a.fontSize - bodySize) < 1) gaps.push(a.y - b.y);
  }
  const lineGap = median(gaps) || bodySize * 1.2;
  const lineWidth = median(lines.map((line) => line.width));

  const blocks: Piece[][] = [];
  let pieces: Piece[] = [];
  let prev: Line | null = null;

  for (const line of lines) {
    // Code listings aren't read aloud; they end the surrounding paragraph.
    if (line.monoRatio >= CODE_LINE_RATIO) {
      if (pieces.length) blocks.push(pieces);
      pieces = [];
      prev = null;
      continue;
    }

    if (prev) {
      const sizeChanged =
        Math.abs(line.fontSize - prev.fontSize) > Math.max(prev.fontSize, 1) * 0.15;
      let breakHere: boolean;
      if (sizeChanged) {
        breakHere = true;
      } else if (line.y > prev.y) {
        // New column: continue only if the sentence clearly does.
        breakHere =
          ENDS_SENTENCE.test(prev.text) ||
          !(STARTS_LOWER.test(line.text) || ENDS_HYPHEN.test(prev.text));
      } else {
        // Leading grows with font size, so compare gaps relative to it.
        const expectedGap = lineGap * (prev.fontSize / (bodySize || prev.fontSize));
        const bigGap = prev.y - line.y > expectedGap * 1.4;
        const endsSentence = ENDS_SENTENCE.test(prev.text);
        const shortEnd = endsSentence && prev.width < lineWidth * 0.8;
        const indented = endsSentence && line.x > prev.x + bodySize * 1.5;
        breakHere = bigGap || shortEnd || indented;
      }
      if (breakHere) {
        blocks.push(pieces);
        pieces = [];
      }
    }

    if (pieces.length) appendLine(pieces, line);
    else pieces.push(...line.pieces);
    prev = line;
  }
  if (pieces.length) blocks.push(pieces);
  return blocks;
}

function appendLine(pieces: Piece[], line: Line) {
  const text = lineText(pieces);
  if (ENDS_HYPHEN.test(text)) {
    if (STARTS_LOWER.test(line.text)) {
      // "exam-" + "ple" -> "example": drop the hyphen.
      const last = pieces[pieces.length - 1];
      pieces[pieces.length - 1] = { ...last, text: last.text.slice(0, -1) };
    }
    // Otherwise keep the hyphen without a space: "Anglo-" + "Saxon".
  } else {
    pieces.push(SPACE);
  }
  pieces.push(...line.pieces);
}

const LIGATURES: Record<string, string> = {
  "ﬀ": "ff",
  "ﬁ": "fi",
  "ﬂ": "fl",
  "ﬃ": "ffi",
  "ﬄ": "ffl",
  "ﬅ": "st",
  "ﬆ": "st",
};

/** Cleans sentence text for speech. */
export function speechText(text: string): string {
  let result = text
    .replace(/[ﬀ-ﬆ]/g, (ch) => LIGATURES[ch] ?? ch)
    .replace(/­/g, "")
    // Circled numbers (code callouts) and bullets aren't meant to be read.
    .replace(/[①-⓿❶-➓•▪●]/g, " ")
    // Letter-spaced capitals: "N O T E" -> "NOTE".
    .replace(/\b(?:\p{Lu} ){2,}\p{Lu}\b/gu, (match) => match.replace(/ /g, ""))
    .replace(/\s+/g, " ")
    .replace(/ ([,.;:!?])/g, "$1")
    .trim();
  // A closing period gives headings and list items a natural pause.
  if (result && !/[.!?:;]["'”’)\]]*$/.test(result)) result += ".";
  return result;
}

const MAX_SENTENCE_LENGTH = 300;

/** Splits overly long sentences at punctuation or spaces. */
function splitLong(start: number, end: number, text: string): Array<[number, number]> {
  const parts: Array<[number, number]> = [];
  while (end - start > MAX_SENTENCE_LENGTH) {
    const window = text.slice(start, start + MAX_SENTENCE_LENGTH);
    let cut = Math.max(
      window.lastIndexOf(", "),
      window.lastIndexOf("; "),
      window.lastIndexOf(": "),
    );
    if (cut < MAX_SENTENCE_LENGTH / 3) cut = window.lastIndexOf(" ");
    if (cut <= 0) cut = MAX_SENTENCE_LENGTH - 1;
    parts.push([start, start + cut + 1]);
    start += cut + 1;
    while (start < end && /\s/.test(text[start])) start++;
  }
  if (end > start) parts.push([start, end]);
  return parts;
}

let segmenter: Intl.Segmenter | null = null;

/** Splits a block of text (a paragraph or heading) into sentences. */
export function blockSentences(pieces: Piece[], page: number, firstIndex: number): Sentence[] {
  // Flatten pieces into text plus a per-character map back to spans.
  let text = "";
  const spans: number[] = [];
  const offsets: number[] = [];
  for (const piece of pieces) {
    for (let i = 0; i < piece.text.length; i++) {
      spans.push(piece.span);
      offsets.push(piece.offset + i);
    }
    text += piece.text;
  }

  segmenter ??= new Intl.Segmenter("en", { granularity: "sentence" });
  const sentences: Sentence[] = [];

  for (const segment of segmenter.segment(text)) {
    let start = segment.index;
    let end = start + segment.segment.length;
    while (start < end && /\s/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;

    for (const [from, to] of splitLong(start, end, text)) {
      const spoken = speechText(text.slice(from, to));
      if (!/\p{L}/u.test(spoken)) continue;

      const ranges: SpanRange[] = [];
      for (let i = from; i < to; i++) {
        const span = spans[i];
        if (span < 0) continue;
        const last = ranges[ranges.length - 1];
        if (last && last.span === span && last.end === offsets[i]) last.end++;
        else ranges.push({ span, start: offsets[i], end: offsets[i] + 1 });
      }

      sentences.push({
        id: `${page}:${firstIndex + sentences.length}`,
        page,
        text: spoken,
        ranges,
      });
    }
  }
  return sentences;
}

/**
 * Sentences to read aloud on a page. `neighbors` are nearby pages, used to
 * recognize running headers and footers.
 */
export function pageSentences(page: RawPage, neighbors: RawPage[] = []): Sentence[] {
  const lines = removePageFurniture(buildLines(page), neighbors.flatMap(buildLines));

  const sentences: Sentence[] = [];
  for (const block of buildBlocks(lines)) {
    sentences.push(...blockSentences(block, page.pageNumber, sentences.length));
  }
  return sentences;
}
