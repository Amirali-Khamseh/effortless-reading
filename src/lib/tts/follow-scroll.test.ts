import { describe, expect, it } from "vitest";

import { BOTTOM_INSET, followScroll, type Box } from "./follow-scroll";

// An 800px tall view starting 100px down the window, 800px wide.
const VIEW: Box = { top: 100, bottom: 900, left: 0, right: 800 };
const VISIBLE = VIEW.bottom - VIEW.top - BOTTOM_INSET;
const READING_LINE = VIEW.top + VISIBLE * 0.35;
const LINE = 20;

/** A one-line sentence whose top is at `top`. */
const line = (top: number, left = 50, right = 700): Box => ({
  top,
  bottom: top + LINE,
  left,
  right,
});

describe("followScroll", () => {
  it("leaves the view alone when the sentence is on the reading line", () => {
    expect(followScroll(VIEW, [line(READING_LINE)])).toBeNull();
  });

  it("doesn't scroll for a sentence that continues on the same line", () => {
    expect(followScroll(VIEW, [line(READING_LINE + 3)])).toBeNull();
  });

  it("moves the page along by one line when reading reaches the next line", () => {
    const delta = followScroll(VIEW, [line(READING_LINE + LINE)]);
    expect(delta?.top).toBeCloseTo(LINE);
    expect(delta?.left).toBe(0);
  });

  it("brings a sentence below the view up to the reading line", () => {
    expect(followScroll(VIEW, [line(1500)])?.top).toBeCloseTo(1500 - READING_LINE);
  });

  it("brings a sentence above the view down to the reading line", () => {
    expect(followScroll(VIEW, [line(-200)])?.top).toBeCloseTo(-200 - READING_LINE);
  });

  it("aligns a sentence spread over several lines by its first line", () => {
    const parts = [line(400, 300, 700), line(400 + LINE, 50, 700), line(400 + 2 * LINE, 50, 200)];
    expect(followScroll(VIEW, parts)?.top).toBeCloseTo(400 - READING_LINE);
  });

  it("starts a sentence too tall for the space below the reading line near the top", () => {
    const tall: Box = { top: 500, bottom: 1100, left: 50, right: 700 };
    expect(followScroll(VIEW, [tall])?.top).toBe(500 - VIEW.top - 24);
  });

  describe("when zoomed in past the page width", () => {
    it("scrolls right just enough to show a sentence cut off on the right", () => {
      expect(followScroll(VIEW, [line(READING_LINE, 600, 1000)])).toEqual({ top: 0, left: 224 });
    });

    it("keeps the start of a sentence wider than the view in sight", () => {
      expect(followScroll(VIEW, [line(READING_LINE, 300, 1400)])).toEqual({ top: 0, left: 276 });
    });

    it("scrolls left to show a sentence cut off on the left", () => {
      expect(followScroll(VIEW, [line(READING_LINE, -150, 200)])).toEqual({ top: 0, left: -174 });
    });
  });

  it("does nothing without highlight boxes", () => {
    expect(followScroll(VIEW, [])).toBeNull();
  });
});

describe("followScroll with a measured player", () => {
  it("keeps the reading line above a taller player", () => {
    const view: Box = { top: 0, bottom: 800, left: 0, right: 600 };
    const sentence: Box[] = [{ top: 500, bottom: 520, left: 50, right: 300 }];
    // With 300px covered, the reading line sits at 35% of the 500px left.
    expect(followScroll(view, sentence, 300)).toEqual({ top: 500 - 500 * 0.35, left: 0 });
  });
});
