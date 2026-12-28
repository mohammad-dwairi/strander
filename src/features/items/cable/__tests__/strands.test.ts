import { describe, expect, it } from "vitest";
import { MOST, strandsOf, type Stretch } from "../strands";

/** The points that a stretch is drawn through, without the bend to its thing. */
const pointsOf = ({ d }: Stretch) =>
  d
    .slice(1)
    .replace(/C.*/, "")
    .split("L")
    .map((point) => point.split(" ").map(Number));

/** All points of one strand, from the top. */
const wayOf = (stretches: readonly Stretch[], strand: number) =>
  stretches
    .filter((one) => one.strand === strand)
    .flatMap(pointsOf)
    .sort(([, one], [, other]) => one - other);

const many = (count: number) =>
  Array.from({ length: count }, (_, at) => 120 + at * 90);

describe("strandsOf", () => {
  it("should draw nothing for a document that shows nothing", () => {
    expect(strandsOf([])).toEqual([]);
  });

  it.each([1, 2, 5, MOST, MOST + 1, 40])(
    "should lead each of %i strands to its thing without a jump",
    (count) => {
      const ends = many(count);
      const stretches = strandsOf(ends);
      ends.forEach((end, strand) => {
        const arriving = stretches.filter(
          ({ strand: one, d }) => one === strand && d.includes("C"),
        );
        expect(arriving).toHaveLength(1);
        expect(arriving[0].d.endsWith(` 66 ${end}`)).toBe(true);

        const way = wayOf(stretches, strand);
        expect(way[0][1]).toBe(strand < MOST ? 0 : ends[strand - MOST] - 46);
        expect(way.at(-1)![1]).toBe(end - 46);
        way.forEach(([x, y], at) => {
          // Beside the text, and never over it.
          expect(x).toBeGreaterThan(8);
          expect(x).toBeLessThan(48);
          if (at === 0) return;
          expect(y - way[at - 1][1]).toBeLessThanOrEqual(6);
          expect(Math.abs(x - way[at - 1][0])).toBeLessThan(7);
        });
      });
    },
  );

  it("should let a strand begin where the one that it follows leaves", () => {
    const stretches = strandsOf(many(MOST + 3));
    for (const strand of [0, 1, 2]) {
      const [x] = wayOf(stretches, strand).at(-1)!;
      const [next] = wayOf(stretches, strand + MOST)[0];
      expect(Math.abs(x - next)).toBeLessThan(0.2);
    }
  });

  it("should draw what is behind before what is in front of it", () => {
    const order = strandsOf(many(5)).map(({ isBehind }) => isBehind);
    expect(order.lastIndexOf(true)).toBeLessThan(order.indexOf(false));
  });

  it("should take things that stand at the top or close to each other", () => {
    for (const { d } of strandsOf([10, 12, 12, 60]))
      expect(d).not.toMatch(/NaN|undefined/);
  });
});
