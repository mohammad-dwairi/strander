// @vitest-environment node
import { expect, it } from "vitest";

const nameOf = (path: string) => path.replace(/\.tsx?$/, "").toLowerCase();

/** The files that an import cannot tell from another on a disk that ignores case, as that of a Mac does. */
const clashesOf = (paths: readonly string[]) =>
  paths.filter((path) =>
    paths.some((other) => other !== path && nameOf(other) === nameOf(path)),
  );

it("should tell files that differ in case alone, also when one draws and the other does not", () => {
  expect(clashesOf(["a/Board.tsx", "a/board.ts", "b/board.ts"])).toEqual([
    "a/Board.tsx",
    "a/board.ts",
  ]);
  expect(clashesOf(["a/Board.tsx", "a/Board.module.css"])).toEqual([]);
});

it("should have no files that a Mac takes for one another", () => {
  const paths = Object.keys(import.meta.glob("../{src,e2e}/**/*"));

  expect(paths).toContain("../src/main.tsx");
  expect(clashesOf(paths)).toEqual([]);
});
