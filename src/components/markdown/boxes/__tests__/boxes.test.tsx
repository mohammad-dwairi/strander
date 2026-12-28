import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "../../markdown";
import { factIn, verdictIn } from "../facts";

const draw = (text: string) =>
  render(<Markdown text={text} level={2} />).container;

describe("a note", () => {
  it("should be called by its kind, or by its own title", () => {
    draw(
      "> [!WARNING]\n> Not in May.\n\n> [!TIP] Look **first**\n> At the log.",
    );

    const warning = screen.getByRole("complementary", { name: "Warning" });
    expect(warning.textContent).toBe("WarningNot in May.");
    const tip = screen.getByRole("complementary", { name: "Tip" });
    expect(tip.querySelector("[data-title]")!.textContent).toBe("Look first");
  });

  it("should be closed or open at first when it is folded", () => {
    const drawn = draw("> [!NOTE]- a\n> b\n\n> [!NOTE]+ c\n> d");

    const [closed, open] = drawn.querySelectorAll("details");
    expect([closed.open, open.open]).toEqual([false, true]);
    expect(closed.querySelector("summary")!.textContent).toBe("a");
  });

  it("should stay a quote where its signs are words", () => {
    const drawn = draw("> \\[!NOTE]\n> a\n\n> [!INFO]\n> b");

    expect(drawn.querySelector("aside")).toBeNull();
    expect(drawn.querySelectorAll("blockquote")).toHaveLength(2);
  });

  it("should draw what is hostile in it as text", () => {
    const html = `<img src="x" onerror="window.hostile = true">`;
    const drawn = draw(
      `> [!NOTE]- ${html}\n> ${html}\n\n<!-- answer -->\n> **${html}**\n>\n> ${html}\n\n<!-- answer --> ${html}`,
    );

    expect(drawn.querySelector("img")).toBeNull();
    expect(drawn.textContent!.split(html)).toHaveLength(6);
  });
});

describe("an answer", () => {
  const drawn = (text: string) =>
    draw(`<!-- answer -->\n${text}`).querySelector("section")!;

  it("should have its first words large, and its facts below it", () => {
    const answer = drawn(
      "> **Does it hold?**\n>\n> Yes. By a margin.\n>\n> - Confidence: high\n> - Decided: 11 December",
    );

    const words = (selector: string) =>
      [...answer.querySelectorAll(selector)].map((one) => one.textContent);
    expect(words("[data-title]")).toEqual(["Does it hold?"]);
    expect(words("[data-verdict]")).toEqual(["Yes. "]);
    expect(words("p")).toEqual(["Yes. By a margin."]);
    expect(words("[data-facts] [data-name]")).toEqual([
      "Confidence:",
      "Decided:",
    ]);
    expect(words("[data-confidence=high]")).toEqual(["Confidence: high"]);
  });

  it("should say when there is none yet", () => {
    const answer = drawn("> **Does it hold?**\n>\n> - Needed by: May");

    expect(answer.dataset.answer).toBe("open");
    expect(answer.textContent).toContain("Not answered yet");
  });

  it("should leave a list as it is when a line of it is no fact", () => {
    const answer = drawn("> **a**\n>\n> - Confidence: high\n> - words");

    expect(answer.querySelector("[data-facts]")).toBeNull();
    expect(answer.dataset.answer).toBe("given");
  });
});

it.each([
  ["Yes. Because of it.", "Yes. "],
  ["Yes.", "Yes."],
  ["PostgreSQL 18.1. It has it.", "PostgreSQL 18.1. "],
  ["Not in this release.", "Not in this release."],
  ["Yes, because", ""],
  ["Is it? Yes.", ""],
  ["It takes much longer than anybody would have thought.", ""],
])("should take the first short sentence for the answer: %s", (text, large) => {
  expect(text.slice(0, verdictIn(text, false))).toBe(large);
});

it("should take bold words for the answer only as a whole", () => {
  expect(verdictIn("Yes. Because", true)).toBe(0);
  expect(verdictIn("Yes.", true)).toBe(4);
});

it("should know a fact by its name", () => {
  expect(factIn("Confidence: Low")).toEqual({ name: 11, confidence: "low" });
  expect(factIn("Decided: May")).toEqual({ name: 8, confidence: undefined });
  expect(factIn("https://web.invalid")).toBeUndefined();
  expect(factIn("no fact")).toBeUndefined();
});
