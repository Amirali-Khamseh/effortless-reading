/**
 * Shows an EPUB as a column of pages, one per content document, inside a
 * shadow root so the book's styles and the app's styles stay apart.
 *
 * Books are untrusted: scripts, frames and event handlers are removed, only
 * the book's own media (images, audio, video, fonts) is loaded, and nothing
 * outside the book is, so opening a book never contacts another site.
 */

import { parseContent, type EpubBook } from "./book";
import { decodeText, isExternal, resolveHref, type Target } from "./paths";

export type ReadingLocation = {
  /** Page number, from 1. */
  page: number;
  /** How far into the page the top of the view is, from 0 to 1. */
  offset: number;
};

/** Styles for the pages themselves. The book's stylesheets come after them and win. */
const BASE_CSS = `
:host {
  display: block;
  padding: 1rem 0 calc(var(--player-inset, 4rem) + 1rem);
}
@media (width < 40rem) {
  :host { padding-top: 0; }
}
.epub-page {
  box-sizing: border-box;
  max-width: 46rem;
  margin: 0 auto 1rem;
  padding: 3.5rem 4rem;
  background: #fff;
  color: #1a1a1a;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12), 0 1px 2px rgb(0 0 0 / 0.06);
  font-family: Georgia, "Times New Roman", serif;
  font-size: calc(1.125rem * var(--epub-text-scale, 1));
  line-height: 1.6;
  overflow-wrap: break-word;
  cursor: var(--tts-cursor, auto);
}
@media (width < 40rem) {
  .epub-page { margin-bottom: 0.5rem; padding: 1.75rem 1.25rem; }
}
.epub-page img, .epub-page video { max-width: 100%; height: auto; }
.epub-page svg { max-width: 100%; }
.epub-page pre { overflow-x: auto; }
.epub-page table { max-width: 100%; }
::highlight(tts-sentence) { background-color: rgb(96 193 229 / 0.35); }
`;

const REMOVED = new Set([
  "script", "iframe", "frame", "frameset", "object", "embed", "applet",
  "base", "meta", "link", "style", "title", "head",
]);
const DROPPED_ATTRIBUTES = new Set([
  "srcset", "ping", "action", "formaction", "srcdoc", "autoplay", "autofocus",
  // Popovers and dialogs open over the whole app, not just the page.
  "popover", "popovertarget", "popovertargetaction", "commandfor", "command", "interestfor",
]);
const RESOURCE_ATTRIBUTES = new Set(["src", "poster", "background"]);
const UNSAFE_URL = /^\s*(?:javascript|vbscript|data:text\/html)/i;
/** Where links out of the book may go. Others could open an app on the reader's computer. */
const SAFE_LINK = /^(?:https?|mailto|tel):/i;

/** The only kinds of files loaded from a book. */
const MEDIA_TYPE = /^(?:image|audio|video|font)\/[\w.+-]+$/;
const TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif",
  webp: "image/webp", avif: "image/avif", svg: "image/svg+xml",
  ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2",
  mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "video/mp4",
};

/** Submitting a book's form would reload the app. */
const blockSubmit = (event: Event) => event.preventDefault();

/** Points the book's `html` and `body` styles at the elements that stand in for them. */
export function scopeSelector(selector: string) {
  return selector.replace(
    /(^|[\s>+~,(])(html|body|:root)(?=$|[\s>+~,.:#[)])/gi,
    (_, before: string, name: string) =>
      before + (name.toLowerCase() === "body" ? ".epub-body" : ".epub-html"),
  );
}

export class EpubView {
  private root: ShadowRoot;
  private pages: HTMLElement[] = [];
  private urls = new Map<string, string | null>();
  private sheets = new Map<string, CSSStyleSheet>();
  private fontRules: string[] = [];
  private fontSheet: CSSStyleSheet | null = null;
  private sectionIndex: Map<string, number>;

  constructor(
    private book: EpubBook,
    /** The element that scrolls. */
    private container: HTMLElement,
    host: HTMLElement,
  ) {
    this.root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    this.root.addEventListener("submit", blockSubmit);
    this.sectionIndex = new Map(book.sections.map((path, index) => [path, index]));
  }

  get pageCount() {
    return this.pages.length;
  }

  /** The element of a page, numbered from 1. */
  page(pageNumber: number): HTMLElement | undefined {
    return this.pages[pageNumber - 1];
  }

  pageNumberOf(path: string): number | null {
    const index = this.sectionIndex.get(path);
    return index === undefined ? null : index + 1;
  }

  /** Builds the pages, yielding now and then so a long book doesn't freeze the page. */
  async render(signal?: AbortSignal) {
    const base = new CSSStyleSheet();
    base.replaceSync(BASE_CSS);

    const fragment = document.createDocumentFragment();
    let lastYield = performance.now();
    for (const [index, path] of this.book.sections.entries()) {
      if (performance.now() - lastYield > 30) {
        await new Promise((resolve) => setTimeout(resolve));
        signal?.throwIfAborted();
        lastYield = performance.now();
      }
      const page = this.buildPage(path);
      page.dataset.page = String(index + 1);
      this.pages.push(page);
      fragment.append(page);
    }

    if (this.fontRules.length) {
      // Fonts declared inside a shadow root aren't used, so they go on the document.
      this.fontSheet = new CSSStyleSheet();
      this.fontSheet.replaceSync(this.fontRules.join("\n"));
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.fontSheet];
    }
    this.root.adoptedStyleSheets = [base, ...this.sheets.values()];
    this.root.replaceChildren(fragment);
  }

  setTextScale(scale: number) {
    (this.root.host as HTMLElement).style.setProperty("--epub-text-scale", String(scale));
  }

  /** The page under a point on screen. */
  pageAt(clientY: number): number {
    let low = 0;
    let high = this.pages.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (this.pages[mid].getBoundingClientRect().top <= clientY) low = mid;
      else high = mid - 1;
    }
    return low + 1;
  }

  /** The page being read: the one a quarter of the way down the view. */
  currentPage(): number {
    const view = this.container.getBoundingClientRect();
    return this.pageAt(view.top + view.height / 4);
  }

  /** Which of `entries` (such as the table of contents) is being read, or -1 for none yet. */
  currentEntry(entries: Target[]): number {
    const view = this.container.getBoundingClientRect();
    const line = view.top + view.height / 4;
    const current = this.pageAt(line);
    let active = -1;
    entries.forEach((entry, index) => {
      const page = this.pageNumberOf(entry.path);
      if (!page || page > current) return;
      if (page < current || !entry.fragment) {
        active = index;
        return;
      }
      const element = this.targetElement(entry);
      if (element && element.getBoundingClientRect().top <= line) active = index;
    });
    return active;
  }

  location(): ReadingLocation {
    const top = this.container.getBoundingClientRect().top;
    const page = this.pageAt(top);
    const rect = this.pages[page - 1]?.getBoundingClientRect();
    if (!rect?.height) return { page, offset: 0 };
    return { page, offset: Math.min(Math.max((top - rect.top) / rect.height, 0), 1) };
  }

  scrollToLocation({ page, offset }: ReadingLocation) {
    const element = this.page(page);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    this.scrollBy(rect.top + rect.height * offset - this.container.getBoundingClientRect().top);
  }

  scrollToPage(pageNumber: number) {
    const element = this.page(pageNumber);
    if (element) this.scrollToElement(element);
  }

  /** Scrolls to a link target in the book. Returns false if it isn't in the book. */
  scrollToTarget(target: Target): boolean {
    const element = this.targetElement(target);
    if (!element) return false;
    this.scrollToElement(element);
    return true;
  }

  targetElement({ path, fragment }: Target): Element | null {
    const page = this.pageNumberOf(path);
    const element = page ? this.page(page) : undefined;
    if (!element) return null;
    if (!fragment) return element;
    const id = CSS.escape(fragment);
    return element.querySelector(`[id="${id}"], a[name="${id}"]`) ?? element;
  }

  /** The book link a click landed on, if any. */
  linkAt(event: Event): Target | null {
    for (const node of event.composedPath()) {
      if (node === this.root) break;
      if (node instanceof Element && node.hasAttribute("data-epub-path")) {
        return {
          path: node.getAttribute("data-epub-path")!,
          fragment: node.getAttribute("data-epub-fragment"),
        };
      }
    }
    return null;
  }

  destroy() {
    this.root.removeEventListener("submit", blockSubmit);
    this.root.replaceChildren();
    this.root.adoptedStyleSheets = [];
    if (this.fontSheet) {
      const fontSheet = this.fontSheet;
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== fontSheet);
    }
    for (const url of this.urls.values()) if (url) URL.revokeObjectURL(url);
    this.urls.clear();
    this.pages = [];
  }

  private scrollToElement(element: Element) {
    const margin = this.pages.includes(element as HTMLElement) ? 16 : 24;
    const top = element.getBoundingClientRect().top;
    this.scrollBy(top - this.container.getBoundingClientRect().top - margin);
  }

  private scrollBy(top: number) {
    this.container.scrollTop += top;
  }

  /**
   * A URL for a media file in the book, or null if there's no such file or it
   * isn't media. Blob URLs share the app's origin, so a page or an SVG with a
   * script, opened in a tab of its own, would run as the app. Only media gets
   * one, and SVGs become data: URLs, which get an origin of their own.
   */
  private resourceUrl(path: string): string | null {
    if (this.urls.has(path)) return this.urls.get(path)!;
    const bytes = this.book.file(path);
    // A book can claim any type for a file, so a type that isn't media is ignored.
    const type = [this.book.mediaTypes.get(path), TYPES[path.split(".").pop()?.toLowerCase() ?? ""]]
      .find((candidate) => candidate && MEDIA_TYPE.test(candidate));
    let url: string | null = null;
    if (bytes && type === "image/svg+xml") {
      url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(decodeText(bytes))}`;
    } else if (bytes && type) {
      url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type }));
    }
    this.urls.set(path, url);
    return url;
  }

  private resolveResource(from: string, href: string): string | null {
    const value = href.trim();
    if (/^data:/i.test(value) && !UNSAFE_URL.test(value)) return value;
    const target = resolveHref(from, value);
    return target ? this.resourceUrl(target.path) : null;
  }

  /** Points `url()`s at files in the book and drops those that leave it. */
  private rewriteCss(css: string, from: string, depth = 0): string {
    return css
      .replace(
        /@import\s+(?:url\(\s*)?(["']?)([^"')\s;]+)\1\s*\)?[^;]*;/gi,
        (_, _quote: string, href: string) => {
          const target = resolveHref(from, href);
          const bytes = target && depth < 4 ? this.book.file(target.path) : null;
          return bytes ? this.rewriteCss(decodeText(bytes), target!.path, depth + 1) : "";
        },
      )
      .replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (match, _quote: string, href: string) => {
        // References to elements in the same document, such as SVG gradients.
        if (href.startsWith("#")) return match;
        const url = this.resolveResource(from, href);
        return url ? `url("${url}")` : "none";
      });
  }

  private addStylesheet(key: string, css: string, from: string) {
    if (this.sheets.has(key)) return;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(this.rewriteCss(css, from));
    this.scopeRules(sheet, sheet.cssRules);
    this.sheets.set(key, sheet);
  }

  private scopeRules(owner: CSSStyleSheet | CSSGroupingRule, rules: CSSRuleList) {
    for (let i = rules.length - 1; i >= 0; i--) {
      const rule = rules[i];
      if (rule instanceof CSSStyleRule) {
        rule.selectorText = scopeSelector(rule.selectorText);
      } else if (rule instanceof CSSFontFaceRule) {
        // Fonts whose files aren't in the book are left out.
        if (rule.cssText.includes("url(")) this.fontRules.push(rule.cssText);
        owner.deleteRule(i);
      } else if (rule instanceof CSSGroupingRule) {
        this.scopeRules(rule, rule.cssRules);
      }
    }
  }

  private buildPage(path: string): HTMLElement {
    const page = document.createElement("article");
    page.className = "epub-page";
    const bytes = this.book.file(path);
    if (!bytes) return page;

    const doc = parseContent(decodeText(bytes), this.book.mediaTypes.get(path));

    for (const element of Array.from(doc.querySelectorAll("link, style"))) {
      if (element.localName === "style") {
        // The same styles often repeat in every chapter; relative URLs depend on the folder.
        const css = element.textContent ?? "";
        const folder = path.slice(0, path.lastIndexOf("/") + 1);
        this.addStylesheet(`${folder}\n${css}`, css, path);
        continue;
      }
      const rel = (element.getAttribute("rel") ?? "").toLowerCase().split(/\s+/);
      const target = resolveHref(path, element.getAttribute("href") ?? "");
      const css = target && rel.includes("stylesheet") && !rel.includes("alternate")
        ? this.book.file(target.path)
        : null;
      if (target && css) this.addStylesheet(target.path, decodeText(css), target.path);
    }

    const htmlElement = doc.documentElement;
    const body = doc.body ?? htmlElement;
    this.sanitize(body, path);

    const html = document.createElement("div");
    html.className = "epub-html";
    const bodyWrapper = document.createElement("div");
    bodyWrapper.className = `epub-body ${body === htmlElement ? "" : body.getAttribute("class") ?? ""}`.trim();
    for (const [wrapper, source] of [[html, htmlElement], [bodyWrapper, body]] as const) {
      const lang = source.getAttribute("lang") ?? source.getAttribute("xml:lang");
      const dir = source.getAttribute("dir");
      if (lang) wrapper.lang = lang;
      if (dir) wrapper.dir = dir;
    }
    const style = body.getAttribute("style");
    if (style && body !== htmlElement) bodyWrapper.setAttribute("style", this.rewriteCss(style, path));

    for (const child of Array.from(body.childNodes)) {
      bodyWrapper.append(document.importNode(child, true));
    }
    html.append(bodyWrapper);
    page.append(html);
    return page;
  }

  /** Removes anything that could run code or load from the network, and wires up links. */
  private sanitize(root: Element, path: string) {
    for (const element of Array.from(root.querySelectorAll("*"))) {
      const name = element.localName.toLowerCase();
      // SVG animations can rewrite links into javascript: URLs.
      const animatesLink =
        (name === "set" || name.startsWith("animate")) &&
        /href/i.test(element.getAttribute("attributeName") ?? "");
      if (REMOVED.has(name) || animatesLink) {
        element.remove();
        continue;
      }

      for (const attribute of Array.from(element.attributes)) {
        const attr = attribute.localName.toLowerCase();
        const value = attribute.value;
        if (attr.startsWith("on") || DROPPED_ATTRIBUTES.has(attr) || UNSAFE_URL.test(value)) {
          element.removeAttributeNode(attribute);
        } else if (attr === "style") {
          attribute.value = this.rewriteCss(value, path);
        } else if (RESOURCE_ATTRIBUTES.has(attr) || (attr === "href" && name !== "a" && name !== "area")) {
          if (attr === "href" && value.trim().startsWith("#")) continue;
          const url = this.resolveResource(path, value);
          if (url) attribute.value = url;
          else element.removeAttributeNode(attribute);
        } else if (attr === "href") {
          this.wireLink(element, attribute, path);
        }
      }
    }
  }

  private wireLink(link: Element, attribute: Attr, path: string) {
    const href = attribute.value.trim();
    if (isExternal(href)) {
      if (!SAFE_LINK.test(href)) {
        link.removeAttributeNode(attribute);
        return;
      }
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer nofollow");
      return;
    }
    const target = resolveHref(path, href);
    if (target && this.sectionIndex.has(target.path)) {
      link.setAttribute("data-epub-path", target.path);
      if (target.fragment) link.setAttribute("data-epub-fragment", target.fragment);
      attribute.value = "#";
    } else {
      link.removeAttributeNode(attribute);
    }
  }
}
