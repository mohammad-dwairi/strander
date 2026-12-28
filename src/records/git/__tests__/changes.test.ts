import { expect, it } from "vitest";
import { coloursOf, countsOf, namesColour } from "../changes";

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

it("should colour what is ignored, with all that is in such a folder, but not what Git knows there", () => {
  const colours = coloursOf([{ path: "dist/kept.js", kind: "modified" }]);
  const ignored = new Set(["dist", "src/a.log"]);
  const of = (path: string) => namesColour(colours, ignored, path);

  expect(["src/a.log", "dist/js/main.js"].map(of)).toEqual([
    "ignored",
    "ignored",
  ]);
  expect(of("dist/kept.js")).toBe("modified");
  expect(["src", "src/b.rs", "distance"].map(of)).toEqual([
    undefined,
    undefined,
    undefined,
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
