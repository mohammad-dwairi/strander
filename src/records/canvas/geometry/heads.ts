import { at, type EndAt, outOf } from "./curve";

export interface Head {
  readonly path: string;
  /** Whether it is full, or covers the line below it, or is of lines alone. */
  readonly look: "full" | "hollow" | "lines";
}

/** What is drawn at an end of a line, with its point on the side. */
export function headsAt(place: EndAt): readonly Head[] {
  const to = (by: number, across: number) => at(outOf(place, by, across));
  const diamond = `M${to(0, 0)} L${to(9, 5.5)} L${to(18, 0)} L${to(9, -5.5)} Z`;
  const feet = `M${to(0, 8)} L${to(13, 0)} L${to(0, -8)}`;
  const bar = (by: number) => `M${to(by, 7)} L${to(by, -7)}`;
  const ring = (by: number): Head => ({
    path: `M${to(by, 0)} A4.5,4.5 0 1 1 ${to(by + 9, 0)} A4.5,4.5 0 1 1 ${to(by, 0)} Z`,
    look: "hollow",
  });
  switch (place.end) {
    case "none":
      return [];
    case "arrow":
      return [
        {
          path: `M${to(0, 0)} L${to(9, 4.5)} L${to(9, -4.5)} Z`,
          look: "full",
        },
      ];
    case "open":
      return [
        { path: `M${to(10, 6)} L${to(0, 0)} L${to(10, -6)}`, look: "lines" },
      ];
    case "triangle":
      return [
        {
          path: `M${to(0, 0)} L${to(14, 8)} L${to(14, -8)} Z`,
          look: "hollow",
        },
      ];
    case "diamond":
      return [{ path: diamond, look: "full" }];
    case "hollowDiamond":
      return [{ path: diamond, look: "hollow" }];
    case "one":
      return [{ path: `${bar(8)} ${bar(13)}`, look: "lines" }];
    case "zeroOrOne":
      return [{ path: bar(8), look: "lines" }, ring(11)];
    case "oneOrMore":
      return [{ path: `${feet} ${bar(17)}`, look: "lines" }];
    case "zeroOrMore":
      return [{ path: feet, look: "lines" }, ring(13)];
  }
}
