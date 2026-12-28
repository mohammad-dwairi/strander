import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandError } from "../../../../ipc/types/command-error";
import type { Item } from "../../../../ipc/types/item";
import type { ItemChange } from "../../../../ipc/types/item-change";
import type { ItemDeletion } from "../../../../ipc/types/item-deletion";
import { detailsOf } from "../draft";
import { isUntouchedScratch } from "../draft-names";
import { createWritings, REST } from "../writings";

const id = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb2";

const version = (text: string, revision = 1): Item => ({
  id,
  projectId: "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01",
  folderId: null,
  place: 1,
  revision,
  details: {
    title: "Raft",
    content: { kind: "document", text, screens: "headings" },
  },
  format: [{ section: "text", state: "written" }],
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
});

/** The saves that wait for an answer, the oldest first. */
let saves: {
  readonly change: ItemChange;
  readonly answer: (item: Item) => void;
  readonly refuse: (error: CommandError) => void;
}[];

let discarded: ItemDeletion[];

let elsewhere: Item;

let writings: ReturnType<typeof createWritings>;

const type = (text: string) =>
  writings.change(id, {
    title: "Raft",
    content: { kind: "document", text, screens: "headings" },
  });

const refusal = (code: string): CommandError => ({
  kind: "user",
  code,
  message: "",
});

const sent = () =>
  saves.map(({ change: { revision, details } }) => [
    revision,
    details.content.kind === "document" && details.content.text,
  ]);

const settle = () => vi.advanceTimersByTimeAsync(0);

const rest = () => vi.advanceTimersByTimeAsync(REST);

beforeEach(() => {
  vi.useFakeTimers();
  saves = [];
  discarded = [];
  writings = createWritings({
    read: () => Promise.resolve(elsewhere),
    save: (change) =>
      new Promise((answer, refuse) => saves.push({ change, answer, refuse })),
    discard: (scratch) => discarded.push(scratch),
  });
  writings.open("0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1", version("a"));
});

afterEach(() => vi.useRealTimers());

describe("an item that two views show", () => {
  it("should end with the last of them", async () => {
    const leaveOne = writings.show(id);
    const leaveOther = writings.show(id);
    type("b");
    writings.end(id);
    saves[0].answer(version("b", 2));
    await settle();
    leaveOne();
    expect(writings.all().has(id)).toBe(true);

    leaveOther();
    expect(writings.all().has(id)).toBe(false);
  });

  it("should go on when somebody types in the one that is left", async () => {
    const leave = writings.show(id);
    writings.end(id);
    type("b");
    await rest();
    expect(sent()).toEqual([[1, "b"]]);
    saves[0].answer(version("b", 2));
    await settle();
    leave();
    expect(writings.all().has(id)).toBe(true);
  });
});

describe("an item that is open", () => {
  const workspaceId = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1";
  const draft = () => writings.all().get(id)!.draft.content;

  it("should follow a later revision while nothing is typed", () => {
    writings.open(workspaceId, version("b", 2));
    expect(draft()).toMatchObject({ text: "b" });

    writings.open(workspaceId, version("a", 1));
    expect(draft()).toMatchObject({ text: "b" });
  });

  it("should keep what is typed and not saved", async () => {
    type("ab");
    writings.open(workspaceId, version("b", 2));
    expect(draft()).toMatchObject({ text: "ab" });

    await rest();
    writings.open(workspaceId, version("b", 2));

    expect(draft()).toMatchObject({ text: "ab" });
  });
});

describe("what is typed", () => {
  it("should be sent once the person rests, and not before", async () => {
    type("ab");
    await vi.advanceTimersByTimeAsync(REST - 1);
    type("abc");
    await vi.advanceTimersByTimeAsync(REST - 1);
    expect(sent()).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);

    expect(sent()).toEqual([[1, "abc"]]);
  });

  it("should wait for the save under way, and go on its revision", async () => {
    type("ab");
    await rest();
    type("abc");
    await rest();
    expect(saves).toHaveLength(1);

    saves[0].answer(version("ab", 2));
    await rest();

    expect(sent()).toEqual([
      [1, "ab"],
      [2, "abc"],
    ]);
  });

  it("should not be sent when it is what the core has", async () => {
    type("ab");
    type("a");
    await rest();

    expect(sent()).toEqual([]);
  });
});

describe("the end", () => {
  it("should come at once for what is saved, and after the last save for the rest", async () => {
    type("ab");
    writings.end(id);
    expect(sent()).toEqual([[1, "ab"]]);
    expect(writings.all().has(id)).toBe(true);

    saves[0].answer(version("ab", 2));
    await settle();

    expect(writings.all().has(id)).toBe(false);
  });

  it("should not come while something is not saved", async () => {
    type("ab");
    writings.end(id);
    saves[0].refuse(refusal("app.internal"));
    await settle();

    expect(writings.all().get(id)).toMatchObject({
      isEnding: false,
      error: { code: "app.internal" },
    });
  });
});

describe("a failure", () => {
  it("should be healed by the next save", async () => {
    type("ab");
    await rest();
    saves[0].refuse(refusal("app.internal"));
    await settle();
    type("abc");
    await rest();
    saves[1].answer(version("abc", 2));
    await settle();

    expect(writings.all().get(id)?.error).toBeUndefined();
  });

  it("should hold what is typed when the item changed elsewhere, until another try", async () => {
    type("ab");
    await rest();
    saves[0].refuse(refusal("item.changed"));
    await settle();
    type("abc");
    await rest();
    writings.saveAll();
    expect(saves).toHaveLength(1);

    elsewhere = version("other", 7);
    void writings.retry(id);
    await settle();

    expect(sent()[1]).toEqual([7, "abc"]);
  });
});

it("should send nothing for an item that was dropped", async () => {
  type("ab");
  writings.drop(id);
  await rest();

  expect(sent()).toEqual([]);
});

it("should discard a scratch without a word once it is left, after the save under way", async () => {
  const scratchId = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb3";
  const scratch = (text: string, revision: number): Item => ({
    ...version(text, revision),
    id: scratchId,
    projectId: null,
    details: { title: text, content: { kind: "scratch", text } },
  });
  const write = (text: string) =>
    writings.change(scratchId, {
      title: "",
      content: { kind: "scratch", text },
    });
  writings.open("0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1", scratch("Ask", 1));
  // The window ends with what it shows, whichever views there are.
  const leaveView = writings.show(scratchId);
  write("Ask Lina");
  await rest();
  write(" ");
  writings.leave();
  expect(discarded).toEqual([]);

  saves[0].answer(scratch("Ask Lina", 2));
  await settle();

  expect(saves).toHaveLength(1);
  expect(discarded).toMatchObject([
    { projectId: null, id: scratchId, revision: 2 },
  ]);
  expect(writings.all().has(scratchId)).toBe(false);
  leaveView();
  expect(discarded).toHaveLength(1);
});

it("should keep the name of a scratch whatever is written in it, also when it is cleared", () => {
  const draft = (title: string) =>
    ({ title, content: { kind: "scratch", text: "## Hello" } }) as const;

  expect(detailsOf(draft("scratch1"), "scratch1").title).toBe("scratch1");
  expect(detailsOf(draft(" "), "Ideas").title).toBe("Ideas");
});

it.each([
  ["scratch12", " ", true],
  ["", "", true],
  ["Ideas", "", false],
  ["scratch1", "Ask Lina", false],
])(
  "should know whether the scratch %j with the text %j is as it was created",
  (title, text, isUntouched) => {
    const draft = { title, content: { kind: "scratch", text } } as const;

    expect(isUntouchedScratch(draft)).toBe(isUntouched);
  },
);
