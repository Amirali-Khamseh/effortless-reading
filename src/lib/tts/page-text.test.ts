import { describe, expect, it } from "vitest";

import { pageSentences, speechText, type RawPage, type TextFragment } from "./page-text";

const HEIGHT = 800;
const BODY = 10;
const LEADING = 12;

type LineSpec =
  | string
  | { text: string; size?: number; x?: number; y?: number; gap?: number; mono?: boolean };

/** Builds a page with one text item per line, laid out top-down. */
function page(pageNumber: number, lines: LineSpec[]): RawPage {
  let y = HEIGHT - 100;
  let span = 0;
  const fragments: TextFragment[] = lines.map((entry) => {
    const line = typeof entry === "string" ? { text: entry } : entry;
    const size = line.size ?? BODY;
    y -= line.gap ?? LEADING;
    return {
      str: line.text,
      span: span++,
      x: line.x ?? 50,
      y: line.y ?? y,
      width: line.text.length * size * 0.5,
      fontSize: size,
      hasEOL: true,
      mono: line.mono ?? false,
    };
  });
  return { pageNumber, height: HEIGHT, fragments };
}

const texts = (p: RawPage, neighbors: RawPage[] = []) =>
  pageSentences(p, neighbors).map((s) => s.text);

describe("speechText", () => {
  it("expands ligatures, drops callouts and collapses letter spacing", () => {
    expect(speechText("N O T E The ﬁrst case ❶ is eﬃcient")).toBe(
      "NOTE The first case is efficient.",
    );
  });

  it("adds a closing period and removes spaces before punctuation", () => {
    expect(speechText("Arrow Functions")).toBe("Arrow Functions.");
    expect(speechText("as is the case here , or not ;")).toBe("as is the case here, or not;");
  });
});

describe("pageSentences", () => {
  it("splits wrapped paragraphs into sentences", () => {
    expect(
      texts(
        page(1, [
          "The quick brown fox jumps over the lazy dog. Then it keeps",
          "running across the field until the sun goes down.",
        ]),
      ),
    ).toEqual([
      "The quick brown fox jumps over the lazy dog.",
      "Then it keeps running across the field until the sun goes down.",
    ]);
  });

  it("rejoins words hyphenated across lines", () => {
    expect(
      texts(page(1, ["A sentence with a word that has been hyphen-", "ated across two lines."])),
    ).toEqual(["A sentence with a word that has been hyphenated across two lines."]);
  });

  it("maps each sentence back to text layer spans and offsets", () => {
    const [first, second] = pageSentences(
      page(1, ["First sentence here. Second", "sentence continues."]),
    );
    expect(first.ranges).toEqual([{ span: 0, start: 0, end: 20 }]);
    expect(second.ranges).toEqual([
      { span: 0, start: 21, end: 27 },
      { span: 1, start: 0, end: 19 },
    ]);
  });

  it("excludes a removed hyphen from the highlighted range", () => {
    const [sentence] = pageSentences(page(1, ["Rejoined exam-", "ple works."]));
    expect(sentence.text).toBe("Rejoined example works.");
    expect(sentence.ranges).toEqual([
      { span: 0, start: 0, end: 13 },
      { span: 1, start: 0, end: 10 },
    ]);
  });

  it("skips code listings but keeps prose with inline code", () => {
    expect(
      texts(
        page(1, [
          "Here is an example:",
          { text: "const x = 1;", mono: true, gap: 20 },
          { text: "console.log(x);", mono: true },
          { text: "That was easy.", gap: 20 },
        ]),
      ),
    ).toEqual(["Here is an example:", "That was easy."]);
  });

  it("skips monospace callout numbers inside prose", () => {
    const p: RawPage = {
      pageNumber: 1,
      height: HEIGHT,
      fragments: [
        { str: "Define it here", span: 0, x: 50, y: 600, width: 70, fontSize: 10, hasEOL: false, mono: false },
        { str: "1", span: 1, x: 122, y: 600, width: 5, fontSize: 10, hasEOL: false, mono: true },
        { str: ", then use it.", span: 2, x: 128, y: 600, width: 70, fontSize: 10, hasEOL: true, mono: false },
      ],
    };
    expect(texts(p)).toEqual(["Define it here, then use it."]);
  });

  it("removes page numbers and headers repeated on nearby pages", () => {
    const withFurniture = (n: number) =>
      page(n, [
        { text: `${n} Chapter 1`, y: HEIGHT - 30 },
        `Content of page ${n} is a complete sentence.`,
        { text: String(n), y: 30 },
      ]);
    expect(texts(withFurniture(5), [withFurniture(4), withFurniture(6)])).toEqual([
      "Content of page 5 is a complete sentence.",
    ]);
  });

  it("keeps a heading as its own sentence", () => {
    expect(
      texts(
        page(1, [
          { text: "Arrow Functions", size: 14 },
          { text: "Body text that is long enough to be the main font size here.", gap: 20 },
        ]),
      ),
    ).toEqual(["Arrow Functions.", "Body text that is long enough to be the main font size here."]);
  });

  it("splits very long sentences at punctuation", () => {
    const clause = "this clause keeps going for a while without stopping";
    const long = Array.from({ length: 8 }, () => clause).join(", ") + ".";
    const sentences = texts(page(1, [long]));
    expect(sentences.length).toBeGreaterThan(1);
    expect(sentences.every((s) => s.length <= 301)).toBe(true);
    expect(sentences.join(" ").replace(/\.(?=.)/g, "")).toContain(clause);
  });

  it("returns nothing for pages without text", () => {
    expect(pageSentences({ pageNumber: 1, height: HEIGHT, fragments: [] })).toEqual([]);
  });
});
