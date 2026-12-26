import { describe, expect, it } from "vitest";
import type { Folder } from "../../ipc/types/Folder";
import type { ItemKind } from "../../ipc/types/ItemKind";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import {
  canMoveTo,
  folderToMove,
  itemToMove,
  type Level,
  pathWords,
  treeOf,
} from "./tree";

const at = "2026-12-01T08:00:00Z";
const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  parentId,
  revision: 1,
  name: id,
  createdAt: at,
  updatedAt: at,
});
const item = (
  title: string,
  folderId: string | null,
  kind: ItemKind = "note",
): ItemSummary => ({
  id: title,
  folderId,
  kind,
  title,
  revision: 1,
  linked: [],
  updatedAt: at,
});
/** Each level as its folders, with what is in them, and the names of its items. */
const names = ({ folders, items }: Level): unknown[] => [
  ...folders.map((level) => [level.folder.name, ...names(level)]),
  ...items.map(({ title }) => title),
];

const folders = [
  folder("Research"),
  folder("Errors", "API"),
  folder("API", "Payments"),
  folder("Payments"),
];

describe("the tree", () => {
  it("should have folders before items, each by its name as a person counts", () => {
    const items = [
      item("Note 10", null),
      item("Note 9", null),
      item("Timeouts", "Errors", "plan"),
    ];

    expect(names(treeOf(folders, items))).toEqual([
      ["Payments", ["API", ["Errors", "Timeouts"]]],
      ["Research"],
      "Note 9",
      "Note 10",
    ]);
  });

  it("should keep of a kind only the items and the folders that lead to one", () => {
    const items = [
      item("Raft", "Research"),
      item("Timeouts", "Errors", "plan"),
      item("Move", null, "plan"),
    ];

    expect(names(treeOf(folders, items, "plan"))).toEqual([
      ["Payments", ["API", ["Errors", "Timeouts"]]],
      "Move",
    ]);
  });

  it("should never lose an item whose folder is gone", () => {
    expect(names(treeOf([], [item("Raft", "Gone")]))).toEqual(["Raft"]);
  });
});

it("should name each folder on the way to one", () => {
  expect(pathWords(folders, "Errors")).toBe("Payments / API / Errors");
  expect(pathWords(folders, null)).toBe("");
});

it("should move a folder anywhere but into itself and to where it is", () => {
  const to = (place: string | null) =>
    canMoveTo(folders, folderToMove(folders[2]), place);

  expect([null, "Research"].map(to)).toEqual([true, true]);
  expect(["Payments", "API", "Errors"].map(to)).toEqual([false, false, false]);
  expect(canMoveTo(folders, itemToMove(item("Raft", null)), null)).toBe(false);
});
