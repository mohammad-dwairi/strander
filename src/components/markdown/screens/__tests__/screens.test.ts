import { describe, expect, it } from "vitest";
import type { Screens } from "../../../../ipc/types/screens";
import { readTree } from "../../tree/tree";
import { type Screen, screensOf } from "../screens";

type Node = Screen["tree"] | Screen["tree"]["children"][number];

const wordsOf = (node: Node): string =>
  "value" in node
    ? node.value
    : "children" in node
      ? node.children.map(wordsOf).join(" ").trim()
      : "";

/** The words of each screen, after the name of the document where that stands. */
const read = (text: string, screens: Screens = "headings", title = "Raft") =>
  screensOf(readTree(text, ""), title, screens).map(({ title, tree }) =>
    [title && `[${title}]`, wordsOf(tree).replace(/\s+/g, " ")]
      .filter(Boolean)
      .join(" "),
  );

const text =
  "intro\n\n# One\n\na\n\n<!-- pagebreak -->\n\nb\n\n## Two\n\n### Three\n\nc";

describe("the screens of a text", () => {
  it.each<[Screens, string[]]>([
    ["headings", ["[Raft] intro", "One a", "b", "Two Three c"]],
    ["all-headings", ["[Raft] intro", "One a", "b", "Two", "Three c"]],
    ["breaks", ["[Raft] intro One a", "b Two Three c"]],
  ])("should start at %s, and always at a break", (screens, all) => {
    expect(read(text, screens)).toEqual(all);
  });

  it("should start with the name, once", () => {
    expect(read("")).toEqual(["[Raft]"]);
    expect(read("## One")).toEqual(["[Raft]", "One"]);
    expect(read("# Raft\n\na\n\n## One")).toEqual(["Raft a", "One"]);
    expect(read("# Raft\n\na", "breaks")).toEqual(["Raft a"]);
  });

  it("should have none without a word", () => {
    const text =
      "<!-- pagebreak -->\n\n<!-- PageBreak -->\n\n## One\n\na\n\n<!--pagebreak-->";

    expect(read(text)).toEqual(["[Raft]", "One a"]);
  });

  it("should not show a comment, and show other HTML as text", () => {
    expect(read("a\n\n<!-- not for them -->\n\n<b>c</b>")).toEqual([
      "[Raft] a <b> c </b>",
    ]);
    expect(read("<!-- a --> b -->")).toEqual(["[Raft] <!-- a --> b -->"]);
  });

  it("should have the footnotes on one of their own", () => {
    const all = read("a[^1]\n\n[^1]: note");

    expect(all).toHaveLength(2);
    expect(all[1]).toContain("note");
  });
});
