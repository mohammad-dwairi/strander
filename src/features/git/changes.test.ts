import { expect, it } from "vitest";
import { coloursOf, countsOf } from "./changes";

it("should colour a folder as new only while everything that changed in it is new", () => {
  const colours = coloursOf([
    { path: "a/new.rs", kind: "untracked" },
    { path: "a/b/new.rs", kind: "added" },
    { path: "c/new.rs", kind: "added" },
    { path: "c/gone.rs", kind: "removed" },
  ]);

  expect([...colours]).toEqual([
    ["a/new.rs", "added"],
    ["a", "added"],
    ["a/b/new.rs", "added"],
    ["a/b", "added"],
    ["c/new.rs", "added"],
    ["c", "modified"],
    ["c/gone.rs", "removed"],
  ]);
});

it("should count new files together, whether Git knows them or not", () => {
  expect(
    countsOf([
      { path: "a", kind: "untracked" },
      { path: "b", kind: "modified" },
      { path: "c", kind: "added" },
    ]),
  ).toEqual([
    { colour: "added", count: 2 },
    { colour: "modified", count: 1 },
  ]);
});
