/**
 * Turns rendered HTML (a page of an EPUB) into sentences to read aloud. Each
 * sentence's ranges point at text nodes by their index in `nodes`, so it can
 * be highlighted in place.
 */

import { blockSentences, SPACE, type Piece, type Sentence } from "./page-text";

/** Elements that start and end a block of text, such as a paragraph or heading. */
const BLOCKS = new Set([
  "address", "article", "aside", "blockquote", "caption", "dd", "details", "div", "dl", "dt",
  "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li",
  "main", "nav", "ol", "p", "section", "summary", "table", "tbody", "td", "tfoot", "th",
  "thead", "tr", "ul",
]);

/** Elements that aren't read: code listings, ruby annotations, math, scripts. */
const SKIPPED = new Set([
  "pre", "rt", "rp", "math", "svg", "script", "style", "template", "textarea", "select",
  "audio", "video",
]);

const OPS_NS = "http://www.idpf.org/2007/ops";

/** Footnote markers, such as "1", "*" or "[12]", aren't part of the sentence. */
const NOTE_MARKER = /^[\s\d*†‡§¶,[\]()–-]*$/;

function epubTypes(element: Element) {
  const type = element.getAttributeNS(OPS_NS, "type") ?? element.getAttribute("epub:type") ?? "";
  return [...type.split(/\s+/), ...(element.getAttribute("role") ?? "").split(/\s+/)];
}

function isSkipped(element: Element, name: string) {
  if (SKIPPED.has(name)) return true;
  if (element.hasAttribute("hidden") || element.getAttribute("aria-hidden") === "true") return true;
  const types = epubTypes(element);
  if (types.some((type) => /^(?:doc-)?(?:noteref|footnote|endnote|rearnote|pagebreak)$/.test(type))) {
    return true;
  }
  return name === "sup" && NOTE_MARKER.test(element.textContent ?? "");
}

export type DomText = {
  sentences: Sentence[];
  /** The text nodes sentence ranges point into. */
  nodes: Text[];
};

export function domSentences(root: Element, page: number): DomText {
  const nodes: Text[] = [];
  const sentences: Sentence[] = [];
  let pieces: Piece[] = [];

  const flush = () => {
    if (pieces.length) sentences.push(...blockSentences(pieces, page, sentences.length));
    pieces = [];
  };

  const walk = (parent: Node) => {
    for (let node = parent.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node as Text;
        if (!text.data) continue;
        pieces.push({ text: text.data, span: nodes.length, offset: 0 });
        nodes.push(text);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const element = node as Element;
        const name = element.localName.toLowerCase();
        if (name === "br") {
          pieces.push(SPACE);
          continue;
        }
        if (isSkipped(element, name)) continue;
        const block = BLOCKS.has(name);
        if (block) flush();
        walk(element);
        if (block) flush();
      }
    }
  };

  walk(root);
  flush();
  return { sentences, nodes };
}
