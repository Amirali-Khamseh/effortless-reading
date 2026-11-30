import { describe, expect, it } from "vitest";

import { pageFromDestinationName } from "./missing-destinations";

describe("pageFromDestinationName", () => {
  it("reads the page from names like p62 and page.62", () => {
    expect(pageFromDestinationName("p62", 700)).toBe(62);
    expect(pageFromDestinationName("page.62", 700)).toBe(62);
    expect(pageFromDestinationName("P7", 700)).toBe(7);
  });

  it("ignores pages outside the book", () => {
    expect(pageFromDestinationName("p0", 700)).toBeNull();
    expect(pageFromDestinationName("p701", 700)).toBeNull();
  });

  it("ignores names that don't name a page", () => {
    expect(pageFromDestinationName("preface", 700)).toBeNull();
    expect(pageFromDestinationName("B18437_06_eBook.indd:Chapter 6:120", 700)).toBeNull();
    expect(pageFromDestinationName("idm762", 700)).toBeNull();
  });
});
