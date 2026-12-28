import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "../../markdown/markdown";
import {
  dayIn,
  dayOfClock,
  isoDay,
  monthsIn,
  type Phase,
  readPhases,
  stateOf,
} from "../read-phases";

const day = (text: string) => dayIn(text)!;

describe("a day in a cell", () => {
  it.each([
    ["2027-01-12", "2027-01-12"],
    [" 12 January 2027 ", "2027-01-12"],
    ["3 Feb 2028", "2028-02-03"],
  ])("should be read of %s", (text, iso) => {
    expect(isoDay(day(text))).toBe(iso);
  });

  it.each(["2027-02-30", "31 June 2027", "2027-1-2", "soon", "", "5 Foo 2027"])(
    "should be none: %s",
    (text) => {
      expect(dayIn(text)).toBeUndefined();
    },
  );
});

describe("a phase", () => {
  const phase: Phase = {
    name: "Build",
    from: day("2027-01-12"),
    to: day("2027-01-20"),
  };
  const work = (done: number) => ({ name: "PAY-1", done, count: 3 });
  const says = (today: string, done?: number) =>
    stateOf(phase, day(today), done === undefined ? undefined : work(done))
      .says;

  it("should say what its work has come to", () => {
    expect(says("2027-01-11", 0)).toBe("Starts 12 Jan");
    expect(says("2027-01-20", 1)).toBe("Under way");
    expect(says("2027-01-21", 2)).toBe("1 day late");
    expect(says("2027-01-30", 2)).toBe("10 days late");
    expect(says("2027-01-30", 3)).toBe("Done");
    expect(says("2027-01-10", 3)).toBe("Done");
  });

  it("should say its days alone when nobody knows its work", () => {
    expect(says("2027-01-15")).toBe("12 Jan to 20 Jan");
    expect(says("2027-02-15")).toBe("12 Jan to 20 Jan");
    expect(
      stateOf(phase, day("2027-02-15"), { name: "A", done: 0, count: 0 }).state,
    ).not.toBe("done");
  });

  it("should count by the day where the person is", () => {
    expect(isoDay(dayOfClock(new Date(2027, 0, 12, 23, 59)))).toBe(
      "2027-01-12",
    );
  });
});

describe("a table of phases", () => {
  const head = ["Phase", "From", "To"];

  it("should stay a table when a row has no days, or ends before it begins", () => {
    expect(readPhases([head], [])).toBeUndefined();
    expect(readPhases([head, ["a", "2027-01-12", ""]], [])).toBeUndefined();
    expect(
      readPhases([head, ["a", "2027-01-12", "2027-01-11"]], []),
    ).toBeUndefined();
    expect(
      readPhases([head, ["a", "0227-01-12", "2027-01-11"]], []),
    ).toBeUndefined();
  });

  it("should have the names of the months, and few of them for years", () => {
    const names = (from: string, to: string) =>
      monthsIn(day(from), day(to)).map(({ name }) => name);
    expect(names("2026-12-10", "2027-02-10")).toEqual([
      "December",
      "January",
      "February",
    ]);
    expect(names("2026-12-30", "2027-02-10")).toEqual(["January", "February"]);
    expect(names("2027-01-12", "2027-01-20")).toEqual(["January"]);
    expect(names("2026-01-01", "2029-01-01").length).toBeLessThanOrEqual(7);
  });

  it("should be drawn in a text that leads nowhere, with its days", () => {
    const { container } = render(
      <Markdown
        level={2}
        text={
          "<!-- phases -->\n| Phase | From | To | Work |\n| - | - | - | - |\n| Build | 2020-01-12 | 2020-01-20 | [x](strander://ticket/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01) |"
        }
      />,
    );
    expect(container.querySelector("figure")!.textContent).toBe(
      "JanuaryBuild12 Jan to 20 Jan",
    );
    expect(container.querySelector("button")).toBeNull();
  });
});
