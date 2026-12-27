import { expect, it } from "vitest";
import type { Activity } from "../../ipc/types/Activity";
import type { Did } from "../../ipc/types/Did";
import type { ItemDetails } from "../../ipc/types/ItemDetails";
import { didWords, shownOf } from "./activityWords";
import { addedBy, blocksOf, changedParts } from "./changedParts";

const plan = (steps: string[], approach = "Ask once."): ItemDetails => ({
  title: "Under 400 ms",
  content: {
    ...{ kind: "plan", goal: "Fast.", approach, decisions: [], steps },
    openQuestions: "",
  },
});

it("should give the parts that changed alone, with what is new and what is gone", () => {
  const states = {
    of: "item" as const,
    before: plan(["Price", "Tax"]),
    after: plan(["Price", "Keep it open", "Tax"], "Ask once. Then wait."),
  };

  const parts = changedParts(states);

  expect(parts.map(({ name }) => name)).toEqual(["Approach", "Steps"]);
  expect(parts[1].before.map(({ isChanged }) => isChanged)).toEqual([
    false,
    false,
  ]);
  expect(parts[1].after.map(({ isChanged }) => isChanged)).toEqual([
    false,
    true,
    false,
  ]);
  expect(addedBy(states)).toEqual(
    new Map([
      ["Approach", ["Thenwait"]],
      ["Steps", ["Keepitopen"]],
    ]),
  );
});

it("should keep code with blank lines in it whole", () => {
  expect(blocksOf("One\ntwo\n\n\n```\na\n\nb\n```\nThree")).toEqual([
    "One\ntwo",
    "```\na\n\nb\n```\nThree",
  ]);
});

const did = (
  id: number,
  app: string | null,
  what: Did,
  of = "one",
  undoneBy: number | null = null,
): Activity => ({
  ...{ id, app, projectId: null, undoneBy, at: "2026-12-01T08:00:00Z" },
  place: { in: "item", id: of, kind: "plan", title: of },
  did: what,
});

it("should show what the person did in a row, and what an app wrote at once, as one line", () => {
  const change: Did = { do: "change", parts: ["steps"] };
  const all = [
    did(9, null, change),
    did(8, null, change),
    did(7, null, change, "two"),
    did(6, "Codex", change),
    did(5, "Codex", { do: "create" }),
    did(4, "Codex", change, "two"),
    did(3, "Codex", change, "two"),
  ];

  expect(shownOf(all).map(({ id }) => id)).toEqual([9, 7, 5, 4, 3]);
});

it("should name what was done", () => {
  const words = (what: Did) => didWords(did(1, null, what));
  const ofTicket = (what: Did) =>
    didWords({
      ...did(1, null, what),
      place: {
        ...{ in: "ticket", id: "t", trackerId: "r", kind: "task" },
        ...{ title: "Pay", name: "PAY-12" },
      },
    });

  expect(words({ do: "change", parts: ["approach", "steps"] })).toBe(
    "Changed Approach and Steps",
  );
  expect(words({ do: "change", parts: ["title"] })).toBe("Changed the name");
  expect(ofTicket({ do: "move-to", column: "Doing" })).toBe(
    "Moved PAY-12 to Doing",
  );
  expect(ofTicket({ do: "change", parts: ["due", "labels"] })).toBe(
    "Changed the due date and labels of PAY-12",
  );
});
