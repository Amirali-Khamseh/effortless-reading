// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";

import type { EpubBook } from "./book";
import { EpubView } from "./render";

const CHAPTER = "OEBPS/chapter.xhtml";

/** The types of the blobs the view made, by URL. */
const blobTypes = new Map<string, string>();

beforeAll(() => {
  URL.createObjectURL = (object) => {
    const url = `blob:book/${blobTypes.size + 1}`;
    blobTypes.set(url, (object as Blob).type);
    return url;
  };
  URL.revokeObjectURL = () => {};
});

const xhtml = (body: string) =>
  `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:svg="http://www.w3.org/2000/svg"><body>${body}</body></html>`;

/** Renders a one-chapter book and returns the shadow root it's shown in. */
async function render(
  body: string,
  files: Record<string, string> = {},
  mediaTypes: Record<string, string> = {},
) {
  const bytes = new Map(
    Object.entries({ [CHAPTER]: xhtml(body), ...files }).map(([path, text]) => [
      path,
      new TextEncoder().encode(text),
    ]),
  );
  const book: EpubBook = {
    title: "A book",
    sections: [CHAPTER],
    toc: [],
    mediaTypes: new Map(Object.entries({ [CHAPTER]: "application/xhtml+xml", ...mediaTypes })),
    file: (path) => bytes.get(path) ?? null,
  };
  const container = document.createElement("div");
  const host = document.createElement("div");
  container.append(host);
  document.body.append(container);
  await new EpubView(book, container, host).render();
  return host.shadowRoot!;
}

describe("EpubView", () => {
  it("removes scripts, frames and event handlers", async () => {
    const root = await render(`
      <script>alert(1)</script>
      <iframe src="other.xhtml"></iframe>
      <object data="movie.swf"></object>
      <p id="p" onclick="alert(1)">Text</p>
      <a id="a" href="javascript:alert(1)">Link</a>
      <svg:svg><svg:a id="svg-link" href="#"><svg:set attributeName="href" to="javascript:alert(1)"/></svg:a></svg:svg>
    `);
    expect(root.querySelector("script, iframe, object, set")).toBeNull();
    expect(root.getElementById("p")?.hasAttribute("onclick")).toBe(false);
    expect(root.getElementById("a")?.hasAttribute("href")).toBe(false);
    expect(root.getElementById("p")?.textContent).toBe("Text");
  });

  it("loads only media from the book", async () => {
    const root = await render(
      `<img id="png" src="cover.png"/>
       <img id="page" src="other.xhtml"/>
       <img id="html" src="trap.html"/>
       <img id="mislabeled" src="photo.jpg"/>
       <img id="svg" src="art.svg"/>`,
      {
        "OEBPS/cover.png": "png",
        "OEBPS/other.xhtml": xhtml("<script>alert(1)</script>"),
        "OEBPS/trap.html": "<script>alert(1)</script>",
        "OEBPS/photo.jpg": "<script>alert(1)</script>",
        "OEBPS/art.svg": `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
      },
      {
        "OEBPS/cover.png": "image/png",
        "OEBPS/other.xhtml": "application/xhtml+xml",
        "OEBPS/photo.jpg": "text/html",
      },
    );
    const src = (id: string) => root.getElementById(id)?.getAttribute("src");

    expect(blobTypes.get(src("png")!)).toBe("image/png");
    expect(src("page")).toBeNull();
    expect(src("html")).toBeNull();
    // A book can claim any type, but this file is only ever shown as an image.
    expect(blobTypes.get(src("mislabeled")!)).toBe("image/jpeg");
    // An SVG opened in a tab of its own mustn't run as the app.
    expect(src("svg")).toMatch(/^data:image\/svg\+xml;/);
  });

  it("links out of the book only to the web, email and phone numbers", async () => {
    const root = await render(`
      <a id="web" href="https://example.com/">Web</a>
      <a id="mail" href="mailto:author@example.com">Mail</a>
      <a id="app" href="ms-settings:privacy">App</a>
      <a id="data" href="data:image/svg+xml,&lt;svg/&gt;">Data</a>
      <a id="tab" href="java&#x9;script:alert(1)">Tab</a>
    `);
    const link = (id: string) => root.getElementById(id)!;

    expect(link("web").getAttribute("href")).toBe("https://example.com/");
    expect(link("web").getAttribute("target")).toBe("_blank");
    expect(link("mail").getAttribute("href")).toBe("mailto:author@example.com");
    for (const id of ["app", "data", "tab"]) expect(link(id).hasAttribute("href")).toBe(false);
  });

  it("doesn't let a book open popovers or dialogs over the app", async () => {
    const root = await render(`
      <div id="popup" popover="auto">Fake dialog</div>
      <button id="open" popovertarget="popup">Open</button>
      <button id="modal" commandfor="popup" command="show-modal">Open</button>
      <input id="field" autofocus="autofocus"/>
    `);
    expect(root.getElementById("popup")?.hasAttribute("popover")).toBe(false);
    expect(root.getElementById("open")?.hasAttribute("popovertarget")).toBe(false);
    expect(root.getElementById("modal")?.hasAttribute("commandfor")).toBe(false);
    expect(root.getElementById("field")?.hasAttribute("autofocus")).toBe(false);
  });

  it("doesn't submit a book's forms", async () => {
    const root = await render(`<form id="form"><input name="q"/></form>`);
    const submit = new Event("submit", { bubbles: true, cancelable: true });
    root.getElementById("form")!.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
  });
});
