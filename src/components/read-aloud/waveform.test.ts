import { describe, expect, it } from "vitest";

import { barHeights } from "./waveform";

describe("barHeights", () => {
  it("gives the same book the same shape", () => {
    expect(barHeights("Dune")).toEqual(barHeights("Dune"));
    expect(barHeights("Dune")).not.toEqual(barHeights("Emma"));
  });

  it("keeps every bar between 0.2 and 1", () => {
    const heights = barHeights("A long book title", 200);
    expect(heights).toHaveLength(200);
    for (const height of heights) {
      expect(height).toBeGreaterThanOrEqual(0.2);
      expect(height).toBeLessThanOrEqual(1);
    }
  });
});
