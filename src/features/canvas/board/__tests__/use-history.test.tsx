import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import type { Canvas } from "../../../../ipc/types/canvas";
import type { CanvasNode } from "../../../../ipc/types/canvas-node";
import { useHistory } from "../use-history";

const canvas = (...texts: string[]): Canvas => ({
  nodes: texts.map((text): CanvasNode => ({
    type: "text",
    id: text,
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    colour: null,
    text,
  })),
  edges: [],
  background: "dots",
});

const start = canvas("start");

const show = () =>
  renderHook(() => {
    const [now, setNow] = useState(start);
    return { now, setNow, ...useHistory(now, setNow) };
  }).result;

it("should go back and forth, until something else is done", () => {
  const hook = show();
  const [one, two] = [canvas("one"), canvas("two")];
  expect(hook.current.undo).toBeUndefined();

  act(() => hook.current.commit(one));
  act(() => hook.current.commit(two));
  act(() => hook.current.undo!());
  expect(hook.current.now).toBe(one);
  act(() => hook.current.redo!());
  expect(hook.current.now).toBe(two);
  act(() => hook.current.undo!());
  act(() => hook.current.commit(canvas("other")));

  expect(hook.current.redo).toBeUndefined();
  act(() => hook.current.undo!());
  act(() => hook.current.undo!());
  expect(hook.current.now).toBe(start);
});

it("should undo what was typed in one card at once", () => {
  const hook = show();

  for (const text of ["a", "ab", "abc"])
    act(() => hook.current.commit(canvas(text), "card"));
  act(() => hook.current.undo!());

  expect(hook.current.now).toBe(start);
});

it("should forget its steps when the canvas was changed elsewhere", () => {
  const hook = show();
  act(() => hook.current.commit(canvas("mine")));

  act(() => hook.current.setNow(canvas("theirs")));

  expect(hook.current.undo).toBeUndefined();
});
