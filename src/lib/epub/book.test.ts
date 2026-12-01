// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { DocumentOpenError } from "../open-error";

import { parseEpub } from "./book";
import { decodeText, resolveHref } from "./paths";

const encode = (files: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(files).map(([path, text]) => [path, new TextEncoder().encode(text)]),
  );

const CONTAINER = `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

const opf = (manifest: string, spine: string, spineAttrs = "") => `<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>  The   Art of Reading </dc:title>
  </metadata>
  <manifest>${manifest}</manifest>
  <spine ${spineAttrs}>${spine}</spine>
</package>`;

const XHTML = `<html xmlns="http://www.w3.org/1999/xhtml"><body><p>Hi</p></body></html>`;

describe("parseEpub", () => {
  it("reads the title, reading order and EPUB 3 table of contents", () => {
    const book = parseEpub(
      encode({
        "META-INF/container.xml": CONTAINER,
        "OEBPS/content.opf": opf(
          `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
           <item id="c1" href="Text/chapter%201.xhtml" media-type="application/xhtml+xml"/>
           <item id="c2" href="Text/ch2.xhtml" media-type="application/xhtml+xml"/>
           <item id="img" href="Images/cover.jpg" media-type="image/jpeg"/>`,
          `<itemref idref="c1"/><itemref idref="img"/><itemref idref="c2" linear="no"/>`,
        ),
        "OEBPS/nav.xhtml": `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
          <body>
            <nav epub:type="landmarks"><ol><li><a href="Text/ch2.xhtml">Skip</a></li></ol></nav>
            <nav epub:type="toc"><ol>
              <li><a href="Text/chapter%201.xhtml">One</a>
                <ol><li><a href="Text/chapter%201.xhtml#part-b">One,
                  part B</a></li></ol>
              </li>
              <li><a href="Text/ch2.xhtml">Two</a></li>
              <li><a href="missing.xhtml">Gone</a></li>
            </ol></nav>
          </body></html>`,
        "OEBPS/Text/chapter 1.xhtml": XHTML,
        "OEBPS/Text/ch2.xhtml": XHTML,
      }),
      "art.epub",
    );

    expect(book.title).toBe("The Art of Reading");
    expect(book.sections).toEqual(["OEBPS/Text/chapter 1.xhtml", "OEBPS/Text/ch2.xhtml"]);
    expect(book.toc).toEqual([
      { label: "One", path: "OEBPS/Text/chapter 1.xhtml", fragment: null, depth: 0 },
      { label: "One, part B", path: "OEBPS/Text/chapter 1.xhtml", fragment: "part-b", depth: 1 },
      { label: "Two", path: "OEBPS/Text/ch2.xhtml", fragment: null, depth: 0 },
    ]);
    expect(book.mediaTypes.get("OEBPS/Images/cover.jpg")).toBe("image/jpeg");
    expect(book.file("oebps/text/CH2.xhtml")).not.toBeNull();
  });

  it("falls back to the EPUB 2 NCX table of contents", () => {
    const book = parseEpub(
      encode({
        "META-INF/container.xml": CONTAINER,
        "OEBPS/content.opf": opf(
          `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
           <item id="c1" href="c1.html" media-type="application/xhtml+xml"/>`,
          `<itemref idref="c1"/>`,
          `toc="ncx"`,
        ),
        "OEBPS/toc.ncx": `<?xml version="1.0"?>
          <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
            <navMap>
              <navPoint id="p1"><navLabel><text>Chapter 1</text></navLabel><content src="c1.html"/>
                <navPoint id="p2"><navLabel><text>Section 1.1</text></navLabel><content src="c1.html#s1"/></navPoint>
              </navPoint>
            </navMap>
          </ncx>`,
        "OEBPS/c1.html": XHTML,
      }),
      "book.epub",
    );

    expect(book.toc).toEqual([
      { label: "Chapter 1", path: "OEBPS/c1.html", fragment: null, depth: 0 },
      { label: "Section 1.1", path: "OEBPS/c1.html", fragment: "s1", depth: 1 },
    ]);
  });

  it("uses the file name when the book has no title", () => {
    const book = parseEpub(
      encode({
        "META-INF/container.xml": CONTAINER,
        "OEBPS/content.opf": `<package xmlns="http://www.idpf.org/2007/opf"><metadata/>
          <manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest>
          <spine><itemref idref="c1"/></spine></package>`,
      }),
      "My Book.epub",
    );
    expect(book.title).toBe("My Book");
  });

  it("refuses books with encrypted text", () => {
    const files = encode({
      "META-INF/container.xml": CONTAINER,
      "OEBPS/content.opf": opf(
        `<item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/>`,
        `<itemref idref="c1"/>`,
      ),
      "META-INF/encryption.xml": `<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"
          xmlns:enc="http://www.w3.org/2001/04/xmlenc#">
        <enc:EncryptedData><enc:CipherData><enc:CipherReference URI="OEBPS/c1.xhtml"/></enc:CipherData></enc:EncryptedData>
      </encryption>`,
    });
    expect(() => parseEpub(files, "drm.epub")).toThrow(/DRM/);
  });

  it("refuses files that aren't EPUBs", () => {
    expect(() => parseEpub(encode({ "readme.txt": "hi" }), "x.epub")).toThrow(DocumentOpenError);
  });
});

describe("resolveHref", () => {
  it("resolves relative and encoded links", () => {
    expect(resolveHref("OEBPS/Text/a.xhtml", "../Images/b%20c.png")).toEqual({
      path: "OEBPS/Images/b c.png",
      fragment: null,
    });
    expect(resolveHref("OEBPS/Text/a.xhtml", "#note-1")).toEqual({
      path: "OEBPS/Text/a.xhtml",
      fragment: "note-1",
    });
    expect(resolveHref("OEBPS/Text/my file.xhtml", "b.xhtml")?.path).toBe("OEBPS/Text/b.xhtml");
  });

  it("returns null for links that leave the book", () => {
    expect(resolveHref("a.xhtml", "https://example.com")).toBeNull();
    expect(resolveHref("a.xhtml", "//example.com/x")).toBeNull();
    expect(resolveHref("a.xhtml", "mailto:me@example.com")).toBeNull();
    expect(resolveHref("a.xhtml", "javascript:alert(1)")).toBeNull();
  });
});

describe("decodeText", () => {
  it("honors the declared encoding", () => {
    const bytes = new Uint8Array([
      ...new TextEncoder().encode('<?xml version="1.0" encoding="ISO-8859-1"?><p>caf'),
      0xe9,
      ...new TextEncoder().encode("</p>"),
    ]);
    expect(decodeText(bytes)).toContain("café");
  });
});
