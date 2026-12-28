import { act, render } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useKeptScroll } from "../use-kept-scroll";

const PROJECT = "project";

/** How high the pages are. The place for one is 100 high. */
let height: number;

let kept: ReturnType<typeof useKeptScroll>;

/** The two sides, each with a page. Nothing is laid out here, so it says itself how far it can be scrolled. */
function Sides({ items, at = 0 }: { readonly items: string[]; at?: 0 | 1 }) {
  const here = items.map((itemId) => ({ projectId: PROJECT, itemId }));
  const scroll = useKeptScroll(here, at);
  const { contentRefs } = scroll;
  useLayoutEffect(() => {
    kept = scroll;
  });
  return items.map((_, side) => (
    <div
      key={side}
      data-testid={`${side}`}
      ref={(box) => {
        contentRefs[side].current = box;
        if (!box || Object.hasOwn(box, "scrollTop")) return;
        let top = 0;
        const lowest = () => Math.max(0, height - 100);
        Object.defineProperties(box, {
          clientHeight: { get: () => 100 },
          scrollHeight: { get: () => height },
          scrollTop: {
            get: () => Math.min(top, lowest()),
            set: (to: number) => (top = Math.min(to, lowest())),
          },
        });
      }}
    />
  ));
}

let frames: FrameRequestCallback[];

const drawFrame = () =>
  act(() => frames.splice(0).forEach((draw) => draw(performance.now())));

beforeEach(() => {
  height = 2000;
  frames = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((draw) =>
    frames.push(draw),
  );
  return () => vi.restoreAllMocks();
});

describe("how far a page is scrolled", () => {
  it("should be the same on the side that is made, and not change later", () => {
    const { rerender, getByTestId } = render(<Sides items={["a"]} />);
    getByTestId("0").scrollTop = 500;
    kept.keepScroll();
    rerender(<Sides items={["a", "a"]} at={1} />);
    const box = getByTestId("1");
    expect(box.scrollTop).toBe(500);

    // Such as with the bar beside it, which tells the page of nothing else.
    box.scrollTop = 900;
    drawFrame();
    expect(box.scrollTop).toBe(900);
  });

  it("should come back once the page is high enough", () => {
    const { rerender, getByTestId } = render(<Sides items={["a"]} />);
    const box = getByTestId("0");
    box.scrollTop = 500;
    kept.keepScroll();
    rerender(<Sides items={["b"]} />);
    height = 150;
    kept.comeBackTo({ projectId: PROJECT, itemId: "a" }, 0);
    // What is on screen until then does not move.
    expect(box.scrollTop).toBe(50);
    rerender(<Sides items={["a"]} />);
    drawFrame();
    height = 120;
    drawFrame();
    height = 2000;
    drawFrame();
    expect(box.scrollTop).toBe(500);
    expect(frames).toEqual([]);
  });

  it("should be left to a person who scrolls before that", () => {
    const { rerender, getByTestId } = render(<Sides items={["a"]} />);
    const box = getByTestId("0");
    box.scrollTop = 500;
    kept.keepScroll();
    rerender(<Sides items={["b"]} />);
    kept.comeBackTo({ projectId: PROJECT, itemId: "a" }, 0);
    height = 300;
    rerender(<Sides items={["a"]} />);
    expect(box.scrollTop).toBe(200);
    box.scrollTop = 30;
    height = 2000;
    drawFrame();
    expect(box.scrollTop).toBe(30);
    expect(frames).toEqual([]);
  });
});
