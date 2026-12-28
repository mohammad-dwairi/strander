import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { useState } from "react";
import { Button } from "react-aria-components";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MenuItem } from "../../menu/menu-item";
import { moved } from "../moved";
import styles from "../tab-order.module.css";
import { useTabOrder } from "../use-tab-order";

const opened = vi.fn<(id: string) => void>();

const closed = vi.fn<(id: string) => void>();

const onMove = vi.fn<(id: string, beforeId: string | null) => void>();

function Row() {
  const [ids, setIds] = useState<readonly string[]>(["One", "Two", "Three"]);
  const order = useTabOrder({
    tabs: ids.map((id) => ({ id, name: id })),
    onMove: (id, beforeId) => {
      onMove(id, beforeId);
      setIds(moved(ids, id, beforeId));
    },
    menuEnd: (id) => <MenuItem name="Close" onAction={() => closed(id)} />,
  });
  return (
    <nav aria-label="Row">
      {ids.map((id) => (
        <span key={id} {...order.tab(id, "tab")}>
          <Button onPress={() => opened(id)}>{id}</Button>
          <Button aria-label={`Close ${id}`} />
        </span>
      ))}
      {order.over}
    </nav>
  );
}

const tab = (name: string) => screen.getByRole("button", { name });

const names = () =>
  screen
    .getAllByRole("button", { name: /^(One|Two|Three)$/ })
    .map((button) => button.textContent);

const line = () => document.querySelector<HTMLElement>(`.${styles.line}`);

const dragged = () => document.querySelector(`.${styles.dragged}`);

/** Presses a tab, and moves the pointer to a place in the row, whose tabs are 100 px wide each. */
const drag = (from: HTMLElement, clientX: number, clientY = 10) => {
  const at = { pointerId: 1, pointerType: "mouse", button: 0 };
  fireEvent.pointerDown(from, { ...at, clientX: 50, clientY: 10 });
  fireEvent.pointerMove(from, { ...at, clientX, clientY });
  return () => {
    fireEvent.pointerUp(from, { ...at, clientX, clientY });
    fireEvent.click(from, { detail: 1 });
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const at = [...document.querySelectorAll("[data-tab]")].indexOf(this);
      return at < 0
        ? new DOMRect(0, 0, 300, 20)
        : new DOMRect(at * 100, 0, 100, 20);
    },
  );
});

describe("a list with one of its ids elsewhere", () => {
  const ids = ["a", "b", "c"];

  it.each([
    ["a", "c", "bac"],
    ["c", "a", "cab"],
    ["a", null, "bca"],
    ["b", "b", "abc"],
    ["x", "a", "abc"],
  ])("should have %s before %s", (id, beforeId, expected) => {
    expect(moved(ids, id, beforeId).join("")).toBe(expected);
  });
});

describe("a row of tabs", () => {
  it("should put a tab where the line shows it, and not open it", () => {
    render(<Row />);

    const drop = drag(tab("One"), 180);
    expect(line()!.style.left).toBe("200px");
    expect(dragged()?.textContent).toBe("One");
    drop();

    expect(onMove.mock.calls).toEqual([["One", "Three"]]);
    expect(names()).toEqual(["Two", "One", "Three"]);
    expect(opened).not.toHaveBeenCalled();
    expect(line()).toBeNull();
  });

  it("should put a tab at the end, also beyond the last one", () => {
    render(<Row />);

    drag(tab("One"), 900)();

    expect(onMove.mock.calls).toEqual([["One", null]]);
  });

  it("should not offer a spot that changes nothing, nor one away from the row", () => {
    render(<Row />);

    const besideItself = drag(tab("One"), 120);
    expect(line()).toBeNull();
    besideItself();
    const away = drag(tab("One"), 280, 200);
    expect(line()).toBeNull();
    away();

    expect(onMove).not.toHaveBeenCalled();
  });

  it("should leave everything as it was with Escape", async () => {
    render(<Row />);

    const drop = drag(tab("One"), 280);
    await userEvent.keyboard("{Escape}");
    expect(line()).toBeNull();
    drop();

    expect(onMove).not.toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
  });

  it("should still open a tab that is pressed, also when the hand shakes", async () => {
    render(<Row />);

    await userEvent.click(tab("Two"));
    expect(opened.mock.calls).toEqual([["Two"]]);

    drag(tab("One"), 52);
    expect(dragged()).toBeNull();
  });

  it("should move a tab with the keys, which keeps the focus, and stop at the ends", async () => {
    render(<Row />);
    tab("One").focus();

    await userEvent.keyboard("{Meta>}{Alt>}{ArrowRight}{/Alt}{/Meta}");
    expect(names()).toEqual(["Two", "One", "Three"]);
    expect(document.activeElement).toBe(tab("One"));
    await userEvent.keyboard(
      "{Meta>}{Alt>}{ArrowLeft}{ArrowLeft}{/Alt}{/Meta}",
    );

    expect(names()).toEqual(["One", "Two", "Three"]);
    expect(onMove).toHaveBeenCalledTimes(2);
  });

  it("should move and close a tab from its menu, which the keys open too", async () => {
    render(<Row />);

    fireEvent.contextMenu(tab("One"));
    const menu = await screen.findByRole("menu", { name: "Actions for One" });
    const item = (name: RegExp) => within(menu).getByRole("menuitem", { name });
    expect(item(/Move left/).getAttribute("aria-disabled")).toBe("true");
    const found = await axe.run(menu, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(found.violations).toEqual([]);
    await userEvent.click(item(/Move right/));
    expect(names()).toEqual(["Two", "One", "Three"]);

    tab("Three").focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Close" }),
    );
    expect(closed.mock.calls).toEqual([["Three"]]);
  });
});
