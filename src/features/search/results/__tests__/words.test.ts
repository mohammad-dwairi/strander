import { describe, expect, it } from "vitest";
import { marksOf, startNear } from "../words";

describe("marksOf", () => {
  it("should mark each word wherever it is, and words that share letters once", () => {
    expect(marksOf("Price of a price", "price")).toEqual([
      [0, 5],
      [11, 16],
    ]);
    expect(marksOf("Checkout speed", "speed  check")).toEqual([
      [0, 5],
      [9, 14],
    ]);
    expect(marksOf("abcd", "abc bcd")).toEqual([[0, 4]]);
    expect(marksOf("a.b", ".")).toEqual([[1, 2]]);
    expect(marksOf("Price", " ")).toEqual([]);
  });

  it("should mark nothing where a small letter is longer", () => {
    expect(marksOf("İstanbul price", "price")).toEqual([]);
  });
});

describe("startNear", () => {
  const long = "All that was said before it, in many words, and then the price";

  it("should leave out what stands far before the first word that was found", () => {
    const near = startNear(long, "price");
    expect(near).toBe("…many words, and then the price");
    expect(startNear("The price of it", "price")).toBe("The price of it");
    expect(startNear(long, "nothing")).toBe(long);
    expect(startNear(`${"a".repeat(60)}price`, "price")).toBe(
      `${"a".repeat(60)}price`,
    );
  });
});
