// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { domSentences } from "./dom-text";

function render(html: string) {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
}

/** The text a sentence's ranges cover, read back from the nodes. */
function covered(nodes: Text[], ranges: Array<{ span: number; start: number; end: number }>) {
  return ranges.map((r) => nodes[r.span].data.slice(r.start, r.end)).join("");
}

describe("domSentences", () => {
  it("splits paragraphs and headings into sentences", () => {
    const { sentences } = domSentences(
      render(`<h1>Chapter One</h1>
        <p>It was a bright cold day. The clocks were striking thirteen.</p>`),
      3,
    );
    expect(sentences.map((s) => s.text)).toEqual([
      "Chapter One.",
      "It was a bright cold day.",
      "The clocks were striking thirteen.",
    ]);
    expect(sentences.map((s) => s.id)).toEqual(["3:0", "3:1", "3:2"]);
    expect(sentences.every((s) => s.page === 3)).toBe(true);
  });

  it("maps sentences across inline elements back to their text nodes", () => {
    const { sentences, nodes } = domSentences(
      render(`<p>Read <em>this</em> slowly. Then <a href="#">that</a>.</p>`),
      1,
    );
    expect(sentences.map((s) => s.text)).toEqual(["Read this slowly.", "Then that."]);
    expect(covered(nodes, sentences[0].ranges)).toBe("Read this slowly.");
    expect(covered(nodes, sentences[1].ranges)).toBe("Then that.");
  });

  it("skips code listings, footnote markers and hidden text", () => {
    const { sentences } = domSentences(
      render(`<p>Call the function.<sup>12</sup></p>
        <pre>const x = 1;</pre>
        <p hidden>Secret.</p>
        <p>Done<a epub:type="noteref" href="#n1">*</a>.</p>
        <aside epub:type="footnote"><p>A footnote.</p></aside>`),
      1,
    );
    expect(sentences.map((s) => s.text)).toEqual(["Call the function.", "Done."]);
  });

  it("joins lines broken with <br>", () => {
    const { sentences } = domSentences(render(`<p>Roses are red,<br/>violets are blue.</p>`), 1);
    expect(sentences.map((s) => s.text)).toEqual(["Roses are red, violets are blue."]);
  });
});
