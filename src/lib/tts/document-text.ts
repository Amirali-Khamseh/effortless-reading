import type { PDFDocumentProxy } from "pdfjs-dist";
import type { TextItem, TextMarkedContent } from "pdfjs-dist/types/src/display/api";

import { pageSentences, type RawPage, type Sentence } from "./page-text";

/** Pages on each side used to recognize running headers and footers. */
const NEIGHBOR_PAGES = 2;

/** Loads and caches the sentences to read aloud on each page of a document. */
export class DocumentText {
  private rawPages = new Map<number, Promise<RawPage>>();
  private sentences = new Map<number, Promise<Sentence[]>>();

  constructor(private pdf: PDFDocumentProxy) {}

  get pageCount() {
    return this.pdf.numPages;
  }

  private rawPage(pageNumber: number): Promise<RawPage> {
    let raw = this.rawPages.get(pageNumber);
    if (!raw) {
      raw = (async () => {
        const page = await this.pdf.getPage(pageNumber);
        // Same options as the viewer's text layer, so item order matches its spans.
        const content = await page.getTextContent({
          includeMarkedContent: true,
          disableNormalization: true,
        });
        let span = 0;
        const fragments = content.items
          .filter((item: TextItem | TextMarkedContent): item is TextItem => "str" in item)
          .map((item) => {
            const [, , c, d, x, y] = item.transform as number[];
            return {
              str: item.str,
              span: item.str ? span++ : -1,
              x,
              y,
              width: item.width,
              fontSize: item.height || Math.hypot(c, d),
              hasEOL: item.hasEOL,
              mono: content.styles[item.fontName]?.fontFamily === "monospace",
            };
          });
        return { pageNumber, height: page.getViewport({ scale: 1 }).height, fragments };
      })();
      this.rawPages.set(pageNumber, raw);
    }
    return raw;
  }

  /** Sentences on a page, in reading order. */
  sentencesOn(pageNumber: number): Promise<Sentence[]> {
    let sentences = this.sentences.get(pageNumber);
    if (!sentences) {
      sentences = (async () => {
        const neighbors: RawPage[] = [];
        for (let n = pageNumber - NEIGHBOR_PAGES; n <= pageNumber + NEIGHBOR_PAGES; n++) {
          if (n !== pageNumber && n >= 1 && n <= this.pageCount) {
            neighbors.push(await this.rawPage(n));
          }
        }
        return pageSentences(await this.rawPage(pageNumber), neighbors);
      })();
      this.sentences.set(pageNumber, sentences);
    }
    return sentences;
  }
}
