import { expect, it } from "vitest";
import {
  goneTo,
  type History,
  historyFrom,
  stepped,
  type Stop,
  withLine,
  without,
} from "../history";

const to = (...ids: string[]) =>
  ids.reduce((history, itemId) => goneTo(history, { itemId }), historyFrom({}));

const at = ({ stops, at }: History) => stops[at];

const ids = ({ stops }: History) => stops.map(({ itemId }) => itemId);

it("should go back and forward, and stay at both ends", () => {
  let history = to("a", "b");
  expect(stepped(history, 1)).toBe(history);
  history = stepped(history, -1);
  expect(at(history)).toEqual({ itemId: "a" });
  history = stepped(history, -1);
  expect(stepped(history, -1)).toBe(history);
  expect(at(stepped(history, 1))).toEqual({ itemId: "a" });
});

it("should forget what was ahead once the person goes elsewhere", () => {
  const history = goneTo(stepped(to("a", "b"), -1), { itemId: "c" });
  expect(ids(history)).toEqual([undefined, "a", "c"]);
  expect(at(history)).toEqual({ itemId: "c" });
});

it("should keep the last hundred places", () => {
  const history = to(...Array.from({ length: 150 }, (_, index) => `${index}`));
  expect(history.stops).toHaveLength(100);
  expect(history.stops[0]).toEqual({ itemId: "50" });
  expect(at(history)).toEqual({ itemId: "149" });
});

it("should keep the line of the place on screen alone", () => {
  const history = stepped(to("a", "b"), -1);
  expect(withLine(history)).toBe(history);
  expect(withLine(history, 12).stops).toEqual([
    {},
    { itemId: "a", line: 12 },
    { itemId: "b" },
  ]);
});

it("should leave out what is gone, and what is then twice in a row", () => {
  const isA = ({ itemId }: Stop) => itemId === "a";
  const history = without(to("b", "a", "b"), isA);
  expect(ids(history)).toEqual([undefined, "b"]);
  expect(at(history)).toEqual({ itemId: "b" });

  // The one on screen stays until the person leaves it.
  expect(ids(without(to("a", "b", "a"), isA))).toEqual([undefined, "b", "a"]);
  // Two lines of one file are two places.
  const lines = goneTo(withLine(to("b"), 3), { itemId: "b" });
  expect(without(lines, isA)).toEqual(lines);
});
