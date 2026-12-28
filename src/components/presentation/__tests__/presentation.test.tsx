import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { hostileSamples } from "../../markdown/__tests__/hostile";
import { pathOf } from "../ink";
import { Presentation } from "../presentation";

// Only a real pointer can be captured.
Element.prototype.setPointerCapture = () => {};

const user = userEvent.setup();

const present = (text: string, onEnd = () => {}) =>
  render(
    <Presentation title="Raft" text={text} screens="headings" onEnd={onEnd} />,
  );

const place = () =>
  screen.getByRole("status", { name: /^Screen/ }).getAttribute("aria-label");

const control = (name: string) =>
  within(screen.getByRole("toolbar")).queryByRole("button", { name });

const lines = () => document.querySelectorAll("svg[aria-hidden] > path");

const ink = () => document.querySelector("svg[data-drawing]")!;

/** Draws a line as the pointer does. */
function draw() {
  fireEvent.pointerDown(ink(), { button: 0, buttons: 1 });
  fireEvent.pointerMove(ink(), { buttons: 1 });
  fireEvent.pointerUp(ink());
}

describe("a presentation", () => {
  it("should go through its screens by the keys, and stop at both ends", async () => {
    present("## One\n\n## Two");
    expect(place()).toBe("Screen 1 of 3");

    const after: (string | null)[] = [];
    for (const key of ["ArrowLeft", " ", "PageDown", "ArrowRight", "PageUp"]) {
      await user.keyboard(key === " " ? " " : `{${key}}`);
      after.push(place());
    }

    expect(after).toEqual([1, 2, 3, 3, 2].map((at) => `Screen ${at} of 3`));
    await user.keyboard("{Home}");
    expect(place()).toBe("Screen 1 of 3");
    await user.keyboard("{End}");
    expect(place()).toBe("Screen 3 of 3");
  });

  it("should scroll a long screen before it goes on", () => {
    present("## One");
    const scroller = document.querySelector("h1")!.closest("div")!
      .parentElement!.parentElement!;
    Object.defineProperties(scroller, {
      scrollHeight: { value: 1000 },
      clientHeight: { value: 400 },
    });
    scroller.scrollBy = vi.fn();

    fireEvent.keyDown(window, { key: " " });
    expect(scroller.scrollBy).toHaveBeenCalledOnce();
    expect(place()).toBe("Screen 1 of 2");
    scroller.scrollTop = 600;
    fireEvent.keyDown(window, { key: "ArrowDown", repeat: true });
    expect(place()).toBe("Screen 1 of 2");
    fireEvent.keyDown(window, { key: " " });
    expect(place()).toBe("Screen 2 of 2");
  });

  it("should draw over a screen until the person goes on", async () => {
    present("## One");
    await user.keyboard("d");
    draw();
    draw();
    const drawn = lines().length;
    expect(control("Clear drawing")).toBeTruthy();

    await user.keyboard("{Control>}z{/Control}");
    expect(lines()).toHaveLength(drawn - 1);
    await user.keyboard("c");
    expect(control("Clear drawing")).toBeNull();
    draw();
    await user.keyboard("{ArrowRight}");
    expect(control("Clear drawing")).toBeNull();
    expect(control("Draw")!.getAttribute("aria-pressed")).toBe("true");
    await user.keyboard("p");
    expect(control("Draw")!.getAttribute("aria-pressed")).toBe("false");
    expect(control("Pointer")!.getAttribute("aria-pressed")).toBe("true");
  });

  it("should end with Escape, and with its button", async () => {
    const onEnd = vi.fn();
    present("", onEnd);

    await user.keyboard("{Escape}");
    // The controls are there once the pointer moves.
    fireEvent.pointerMove(screen.getByRole("toolbar"), { clientX: 5 });
    await user.click(control("End presentation")!);

    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it.each(hostileSamples)(
    "should show $name as nothing that acts",
    ({ text }) => {
      present(text);
      const content = document.querySelector("h1")!.parentElement!;

      expect(
        content.querySelectorAll(
          "a, script, style, img, svg:not([data-diagram] > *), iframe, form, button, meta, [style]:not([data-look] *, [data-diagram] > *), .foreign",
        ),
      ).toHaveLength(0);
      expect("hostile" in window).toBe(false);
    },
  );
});

it("should draw a press as a dot, and a move as a curve to its end", () => {
  expect(pathOf([[1, 2]])).toBe("M1 2h0.1");
  expect(
    pathOf([
      [0, 0],
      [10, 0],
      [20, 10],
    ]),
  ).toBe("M0 0Q10 0 15 5L20 10");
});
