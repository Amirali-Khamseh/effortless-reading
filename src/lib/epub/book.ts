/**
 * Reads the structure of an unzipped EPUB: its title, the content documents
 * in reading order, and the table of contents.
 */

import { DocumentOpenError } from "../open-error";

import { decodeText, resolveHref } from "./paths";

const OPS_NS = "http://www.idpf.org/2007/ops";
const CONTENT_TYPES = new Set(["application/xhtml+xml", "text/html"]);

export type TocEntry = {
  label: string;
  /** The content document the entry links to. */
  path: string;
  fragment: string | null;
  depth: number;
};

export type EpubBook = {
  title: string;
  /** Content documents in reading order, as paths in the archive. */
  sections: string[];
  toc: TocEntry[];
  /** Media types from the package manifest, by path. */
  mediaTypes: Map<string, string>;
  /** The bytes of a file in the archive, or null if it's missing. */
  file(path: string): Uint8Array | null;
};

const damaged = () => new DocumentOpenError("This file looks damaged or isn't a valid EPUB.");

export function parseXml(text: string): Document | null {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  return doc.getElementsByTagName("parsererror").length ? null : doc;
}

/**
 * Parses a content document. EPUBs should contain XHTML, but plenty have small
 * XML errors (such as HTML entities) that browsers read fine as HTML.
 */
export function parseContent(text: string, mediaType?: string): Document {
  if (mediaType !== "text/html") {
    const doc = new DOMParser().parseFromString(text, "application/xhtml+xml");
    if (!doc.getElementsByTagName("parsererror").length) return doc;
  }
  return new DOMParser().parseFromString(text, "text/html");
}

/** Elements by local name, whatever their namespace prefix. */
function byName(root: Document | Element, name: string): Element[] {
  return Array.from(root.getElementsByTagNameNS("*", name));
}

function childrenNamed(parent: Element, name: string): Element[] {
  return Array.from(parent.children).filter((child) => child.localName === name);
}

const cleanLabel = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

function epubType(element: Element) {
  return element.getAttributeNS(OPS_NS, "type") ?? element.getAttribute("epub:type") ?? "";
}

/** Entries of an EPUB 3 navigation document's table of contents. */
export function navToc(doc: Document, navPath: string): TocEntry[] {
  const navs = byName(doc, "nav");
  const nav = navs.find((element) => epubType(element).split(/\s+/).includes("toc")) ?? navs[0];
  const list = nav && byName(nav, "ol")[0];
  if (!list) return [];

  const entries: TocEntry[] = [];
  const walk = (ol: Element, depth: number) => {
    for (const li of childrenNamed(ol, "li")) {
      const link = childrenNamed(li, "a")[0];
      const href = link?.getAttribute("href");
      const target = href ? resolveHref(navPath, href) : null;
      const label = cleanLabel((link ?? childrenNamed(li, "span")[0])?.textContent);
      if (target && label) entries.push({ label, ...target, depth });
      for (const nested of childrenNamed(li, "ol")) walk(nested, depth + 1);
    }
  };
  walk(list, 0);
  return entries;
}

/** Entries of an EPUB 2 NCX table of contents. */
export function ncxToc(doc: Document, ncxPath: string): TocEntry[] {
  const navMap = byName(doc, "navMap")[0];
  if (!navMap) return [];

  const entries: TocEntry[] = [];
  const walk = (parent: Element, depth: number) => {
    for (const point of childrenNamed(parent, "navPoint")) {
      const navLabel = childrenNamed(point, "navLabel")[0];
      const label = cleanLabel(navLabel && byName(navLabel, "text")[0]?.textContent);
      const src = childrenNamed(point, "content")[0]?.getAttribute("src");
      const target = src ? resolveHref(ncxPath, src) : null;
      if (target && label) entries.push({ label, ...target, depth });
      walk(point, depth + 1);
    }
  };
  walk(navMap, 0);
  return entries;
}

/** Throws if content documents are encrypted, as they are in DRM-protected books. */
function checkEncryption(file: EpubBook["file"], sections: string[]) {
  const bytes = file("META-INF/encryption.xml");
  const doc = bytes && parseXml(decodeText(bytes));
  if (!doc) return;
  const inBook = new Set(sections);
  // Encrypted fonts are common (font obfuscation) and harmless; encrypted text isn't.
  const encryptsText = byName(doc, "CipherReference").some((reference) => {
    const target = resolveHref("", reference.getAttribute("URI") ?? "");
    return !!target && inBook.has(target.path);
  });
  if (encryptsText) {
    throw new DocumentOpenError("This EPUB is protected with DRM, so it can't be opened here.");
  }
}

/** Reads an unzipped EPUB, given its files by path. */
export function parseEpub(files: Record<string, Uint8Array>, fileName: string): EpubBook {
  const lowerCase = new Map(Object.keys(files).map((path) => [path.toLowerCase(), path]));
  // Some books get the case of their own file names wrong; other readers forgive it.
  const file = (path: string) =>
    files[path] ?? files[lowerCase.get(path.toLowerCase()) ?? ""] ?? null;
  const xml = (path: string) => {
    const bytes = file(path);
    return bytes ? parseXml(decodeText(bytes)) : null;
  };

  const container = xml("META-INF/container.xml");
  const packagePath = container && byName(container, "rootfile")[0]?.getAttribute("full-path");
  const opf = packagePath ? xml(packagePath) : null;
  if (!packagePath || !opf) throw damaged();

  type Item = { path: string; mediaType: string; properties: string[] };
  const items = new Map<string, Item>();
  const mediaTypes = new Map<string, string>();
  for (const element of byName(opf, "item")) {
    const id = element.getAttribute("id");
    const target = resolveHref(packagePath, element.getAttribute("href") ?? "");
    if (!id || !target) continue;
    const item = {
      path: target.path,
      mediaType: element.getAttribute("media-type")?.trim().toLowerCase() ?? "",
      properties: (element.getAttribute("properties") ?? "").split(/\s+/),
    };
    items.set(id, item);
    mediaTypes.set(item.path, item.mediaType);
  }

  const spine = byName(opf, "spine")[0];
  const sections: string[] = [];
  for (const itemref of spine ? childrenNamed(spine, "itemref") : []) {
    const item = items.get(itemref.getAttribute("idref") ?? "");
    if (item && CONTENT_TYPES.has(item.mediaType) && !sections.includes(item.path)) {
      sections.push(item.path);
    }
  }
  if (!sections.length) throw new DocumentOpenError("This EPUB has no readable content.");

  checkEncryption(file, sections);

  let toc: TocEntry[] = [];
  const nav = [...items.values()].find((item) => item.properties.includes("nav"));
  const navBytes = nav && file(nav.path);
  if (nav && navBytes) toc = navToc(parseContent(decodeText(navBytes)), nav.path);
  if (!toc.length) {
    const ncx = items.get(spine?.getAttribute("toc") ?? "");
    const ncxDoc = ncx && xml(ncx.path);
    if (ncx && ncxDoc) toc = ncxToc(ncxDoc, ncx.path);
  }
  const inBook = new Set(sections);
  toc = toc.filter((entry) => inBook.has(entry.path));

  const metadata = byName(opf, "metadata")[0];
  const title =
    cleanLabel(metadata && byName(metadata, "title")[0]?.textContent) ||
    fileName.replace(/\.epub$/i, "");

  return { title, sections, toc, mediaTypes, file };
}
