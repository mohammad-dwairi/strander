import { describe, expect, it } from "vitest";
import type { Folder } from "../../../ipc/types/folder";
import type { ItemKind } from "../../../ipc/types/item-kind";
import type { ItemSummary } from "../../../ipc/types/item-summary";
import {
  canMoveTo,
  canMoveToSpot,
  folderToMove,
  idsIn,
  itemToMove,
  pathWords,
  type Row,
  treeOf,
  withMove,
} from "../tree";

const at = "2026-12-01T08:00:00Z";

let count = 0;

/** Each new one stands after the ones before it. */
const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  parentId,
  place: ++count,
  revision: 1,
  name: id,
  createdAt: at,
  updatedAt: at,
});

const item = (
  title: string,
  folderId: string | null,
  kind: ItemKind = "document",
): ItemSummary => ({
  id: title,
  folderId,
  place: ++count,
  kind,
  title,
  revision: 1,
  linked: [],
  updatedAt: at,
});

/** What is on a level: a folder with what is in it, and an item by its name. */
const names = (rows: readonly Row[]): unknown[] =>
  rows.map((row) =>
    row.folder ? [row.folder.name, ...names(row.rows)] : row.item.title,
  );

const folders = [
  folder("Research"),
  folder("Errors", "API"),
  folder("API", "Payments"),
  folder("Payments"),
];

describe("the tree", () => {
  it("should have folders and items in the order that a person gave them", () => {
    const items = [
      { ...item("Document 10", null), place: 0 },
      item("Document 9", null),
      item("Timeouts", "Errors", "plan"),
    ];

    expect(names(treeOf(folders, items))).toEqual([
      "Document 10",
      ["Research"],
      ["Payments", ["API", ["Errors", "Timeouts"]]],
      "Document 9",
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

describe("a spot between others", () => {
  const items = [item("Raft", null), item("Paxos", null)];
  const spot = (to: string | null, beforeId: string | null) => ({
    to,
    beforeId,
  });
  const ids = (parent: string | null, moved = { folders, items }) =>
    idsIn(moved.folders, moved.items, parent);

  it("should be where something goes, and change nothing beside it", () => {
    expect(ids(null)).toEqual(["Research", "Payments", "Raft", "Paxos"]);
    const move = (id: string, to: string | null, beforeId: string | null) =>
      withMove(folders, items, { id }, spot(to, beforeId));

    expect(ids(null, move("Paxos", null, "Payments"))).toEqual([
      "Research",
      "Paxos",
      "Payments",
      "Raft",
    ]);
    expect(ids(null, move("Research", null, null)).at(-1)).toBe("Research");
    expect(ids("Payments", move("Raft", "Payments", "API"))).toEqual([
      "Raft",
      "API",
    ]);
    // What it would go before is somewhere else, so it goes last, as the core does it.
    expect(ids("Payments", move("Raft", "Payments", "Paxos"))).toEqual([
      "API",
      "Raft",
    ]);
  });

  it("should be offered only when something would change there", () => {
    const raft = itemToMove(items[0]);
    const can = (to: string | null, beforeId: string | null) =>
      canMoveToSpot(folders, items, raft, spot(to, beforeId));

    expect(can(null, "Research")).toBe(true);
    expect(can(null, null)).toBe(true);
    expect(can("Payments", null)).toBe(true);
    expect(can(null, "Raft")).toBe(false);
    expect(can(null, "Paxos")).toBe(false);
    const api = folderToMove(folders[2]);
    expect(canMoveToSpot(folders, items, api, spot("API", "Errors"))).toBe(
      false,
    );
  });
});
