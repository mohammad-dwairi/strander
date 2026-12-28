import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GraphContext } from "../../../../components/diagram/graph-context";
import { Editor } from "../../../../components/editor/editor";
import { Markdown } from "../../../../components/markdown/markdown";
import { drawGraph } from "../draw-graph";

const mermaid = (text: string) => `\`\`\`mermaid\n${text}\n\`\`\``;

const draw = (...texts: string[]) =>
  render(
    <GraphContext value={drawGraph}>
      <Markdown text={texts.map(mermaid).join("\n\n")} level={2} />
    </GraphContext>,
  );

describe("a diagram in a text", () => {
  it.each([
    [
      "flowchart LR\n  a([Begin]) --> b{Paid?}\n  b -->|Yes| c[(Orders)]\n  subgraph Bank\n    b\n  end",
      "Begin, Paid?, Orders",
      ["Bank", "Yes"],
    ],
    [
      'classDiagram\n  Basket "1" *-- "1..*" Line : has\n  class Line {\n    <<entity>>\n    +price: Money\n    +total() Money\n  }',
      "Basket, Line",
      ["has", "1..*", "«entity»", "+price: Money", "+total() Money"],
    ],
    [
      "erDiagram\n  SHOP ||--o{ ORDER : takes\n  ORDER {\n    int id PK\n  }",
      "SHOP, ORDER",
      ["takes"],
    ],
    [
      "stateDiagram-v2\n  [*] --> Open\n  Open --> Paid : pay\n  Paid --> [*]",
      "Open, Paid",
      ["pay"],
    ],
  ])(
    "should be drawn with all of its words: %#",
    async (text, names, words) => {
      draw(text);
      const drawing = await screen.findByRole("img", {
        name: `Diagram of ${names}`,
      });

      for (const word of [...names.split(", "), ...words])
        expect(drawing.textContent).toContain(word);
      expect(document.querySelector("pre")).toBeNull();
      expect(drawing.innerHTML).not.toMatch(/NaN|undefined/);
    },
  );

  it("should have everything within its picture", async () => {
    draw(
      "flowchart TB\n  subgraph A long name of a group\n    a --> b\n  end\n  a --> a\n  b -->|again and again| a",
    );
    const drawing = await screen.findByRole("img");
    const [x, y, width, height] = drawing
      .getAttribute("viewBox")!
      .split(" ")
      .map(Number);

    const spots = [...drawing.querySelectorAll("tspan")].map((line) => [
      Number(line.getAttribute("x")),
      Number(line.getAttribute("y")),
    ]);
    // What is on a shape has its place within that one.
    const own = spots.filter((_, index) => {
      const line = drawing.querySelectorAll("tspan")[index];
      return !line.closest("[data-shape]");
    });
    expect(own.length).toBeGreaterThan(1);
    for (const [left, top] of own) {
      expect(left).toBeGreaterThanOrEqual(x);
      expect(left).toBeLessThanOrEqual(x + width);
      expect(top).toBeGreaterThanOrEqual(y);
      expect(top).toBeLessThanOrEqual(y + height);
    }
  });

  it("should be shown as it was written when it cannot be read, with the reason", async () => {
    draw("flowchart TB\n  a --> ]");

    expect(await screen.findByText(/^Line 2: /)).toBeDefined();
    expect(document.querySelector("pre")!.textContent).toContain("a --> ]");
  });

  it("should not be drawn when it is so large that it would hold the window", async () => {
    const many = Array.from({ length: 101 }, (_, index) => `n${index}`);
    draw(`flowchart TB\n  ${many.join(" & ")}`);

    expect(
      await screen.findByText(/a diagram in a text has room for 100 parts/),
    ).toBeDefined();
  });

  it("should draw what tries to act as words", async () => {
    const act = "window.hostile = true";
    draw(
      `flowchart TB\n  a["<img src=x onerror='${act}'>"] --> b\n  click a "javascript:${act}"\n  click b call act()\n  style a fill:url(//web.invalid)\n  b -->|"<script>act()</script>"| c`,
    );
    const drawing = await screen.findByRole("img");

    expect(drawing.textContent).toContain("<script>act()</script>");
    expect(drawing.querySelector("img, script, a, foreignObject")).toBeNull();
    expect(drawing.outerHTML).not.toMatch(/web\.invalid|javascript:/);
    expect(window).not.toHaveProperty("hostile");
  });

  it("should be drawn in an editor, and keep its code there", async () => {
    render(
      <GraphContext value={drawGraph}>
        <Editor
          label="Text"
          text={mermaid("flowchart TB\n  a[Ask] --> b[Answer]")}
          onChange={() => {}}
          level={2}
          placeholder="Write."
          maxLength={9999}
        />
      </GraphContext>,
    );

    expect(
      await screen.findByRole("img", { name: "Diagram of Ask, Answer" }),
    ).toBeDefined();
    await waitFor(() =>
      expect(screen.getByText(/flowchart TB/).tagName).toBe("CODE"),
    );
  });
});
