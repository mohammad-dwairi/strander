import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "../../markdown";
import { answerIn } from "../table-looks";

const draw = (text: string) =>
  render(<Markdown text={text} level={2} />).container;

describe("a comparison", () => {
  it("should show what was chosen and how each option answers, with its words", () => {
    const drawn = draw(
      "<!-- comparison -->\n| | **Pool** | Queue |\n| - | - | - |\n| Fast | Yes, 180 ms | No |\n| Work | None | Partly |",
    );

    const words = (selector: string) =>
      [...drawn.querySelectorAll(selector)].map((one) => one.textContent);
    expect(words("[data-chosen]")).toEqual(["Pool", "Yes, 180 ms", "None"]);
    expect(words("[data-says=yes]")).toEqual(["Yes"]);
    expect(words("[data-says=no]")).toEqual(["No"]);
    expect(words("[data-says=partly]")).toEqual(["Partly"]);
    expect(screen.getByRole("table")).toBeTruthy();
  });

  it("should take only a whole word for an answer", () => {
    expect(answerIn("Yes")).toEqual({ says: "yes", length: 3 });
    expect(answerIn("no (one only)")).toEqual({ says: "no", length: 2 });
    for (const text of ["None", "Yesterday", "No bank does", ""])
      expect(answerIn(text)).toBeUndefined();
  });
});

describe("a chart", () => {
  const rows = "| Week | Paid, € |\n| - | - |\n| 1 | 10 |\n| 2 | 1,250 |";

  it("should be drawn of the table, and say its numbers", () => {
    draw(`<!-- chart: line -->\n${rows}`);
    expect(
      screen.getByRole("img", { name: "Paid: from 10 € to 1,250 €" }),
    ).toBeTruthy();

    const bars = draw(`<!-- chart: bars -->\n${rows}`);
    expect(bars.textContent).toBe("110 €21,250 €");
  });

  it("should have no more of what is written in its style than a number", () => {
    const drawn = draw(
      "<!-- chart: bars -->\n| a | b |\n| - | - |\n| c | 1;background:url(//web.invalid) |",
    );
    expect(drawn.querySelector("[data-series]")!.getAttribute("style")).toBe(
      "--share: 1;",
    );
  });

  it("should show a number with the one before", () => {
    const drawn = draw(
      "<!-- chart: numbers -->\n| | Now | Before |\n| - | - | - |\n| Failed, % | 0.4 | 1.2 |",
    );
    expect(drawn.textContent).toBe("Failed, %0.41.2 before");
  });

  it.each([
    [
      "it has no numbers",
      "<!-- chart: bars -->\n| a | b |\n| - | - |\n| c | d |",
    ],
    ["the kind is none", `<!-- chart: pie -->\n${rows}`],
    [
      "the comment is not right above it",
      `<!-- chart: bars -->\n\na\n\n${rows}`,
    ],
    [
      "it is in a quote",
      `> <!-- chart: bars -->\n${rows.replace(/^/gm, "> ")}`,
    ],
  ])("should stay a table when %s", (_, text) => {
    const drawn = draw(text);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(drawn.querySelector("[data-series]")).toBeNull();
  });
});
