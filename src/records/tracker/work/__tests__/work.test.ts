import { describe, expect, it } from "vitest";
import type { TicketSummary } from "../../../../ipc/types/ticket-summary";
import { cleanKey, isKey, keyFor } from "../key";
import { changeForLane, lanesOf } from "../lanes";
import {
  moveInto,
  spotIn,
  withProperties,
  withSpot,
  withTicket,
} from "../moves";
import { found, namedTicket, workOf } from "../work";

const at = "2026-12-01T08:00:00Z";

const ticket = (
  number: number,
  title: string,
  more: Partial<TicketSummary> = {},
): TicketSummary => ({
  id: `t${number}`,
  number,
  revision: 1,
  kind: "task",
  title,
  parentId: null,
  columnId: "to-do",
  sprintId: null,
  priority: "medium",
  labels: [],
  points: null,
  due: null,
  colour: null,
  place: `i${number}`,
  criteriaDone: 0,
  criteriaCount: 0,
  commentCount: 0,
  linkCount: 0,
  pullRequests: [],
  createdAt: at,
  updatedAt: at,
  ...more,
});

const cards = ticket(1, "Pay by card", { kind: "epic", colour: "cyan" });

const refunds = ticket(2, "Refunds", { kind: "epic", colour: "orange" });

const code = ticket(3, "Ask for the code", {
  parentId: cards.id,
  labels: ["checkout", "bank"],
  sprintId: "over",
});

const total = ticket(4, "The total is wrong", { priority: "urgent" });

const draw = ticket(5, "Draw the total", {
  kind: "subtask",
  parentId: total.id,
  columnId: "done",
});

const receipt = ticket(6, "Send a receipt", { labels: ["bank"] });

const work = workOf({
  tracker: {
    id: "tracker",
    revision: 1,
    key: "PAY",
    details: { name: "Payments", usesSprints: true },
    columns: [
      { id: "to-do", name: "To do", meaning: "to-do" },
      { id: "done", name: "Done", meaning: "done" },
    ],
    createdAt: at,
    updatedAt: at,
  },
  sprints: [
    {
      id: "over",
      number: 1,
      revision: 1,
      details: { goal: "", days: null },
      state: "finished",
      result: null,
    },
  ],
  tickets: [cards, refunds, code, total, draw, receipt],
});

const ids = (tickets: readonly TicketSummary[]) => tickets.map(({ id }) => id);

describe("workOf", () => {
  it("should have neither epics nor subtasks among the work", () => {
    expect(ids(work.work)).toEqual(["t3", "t4", "t6"]);
    expect(ids(work.partsOf(total))).toEqual(["t5"]);
    expect(work.epicOf(code)).toBe(cards);
    expect(work.epicOf(draw)).toBeUndefined();
  });

  it("should have what a finished sprint left in the backlog again", () => {
    expect(work.sprintOf(code)).toBeUndefined();
  });

  it("should find by the key and by any words of the title", () => {
    expect(ids(found(work, work.work, "pay-4"))).toEqual(["t4"]);
    expect(ids(found(work, work.work, "code THE"))).toEqual(["t3"]);
    expect(found(work, work.work, " ")).toBe(work.work);
    expect(found(work, work.work, "refund")).toEqual([]);
  });

  it.each([
    ["pay-4-total", "t4"],
    ["fix/PAY-6", "t6"],
    ["repay-4", undefined],
    ["pay-44", undefined],
    ["pay-4b", undefined],
    ["faster", undefined],
  ])("should find in %s the ticket that it names", (text, id) => {
    expect(namedTicket([work], ["", text])?.ticketId).toBe(id);
  });
});

describe("lanes", () => {
  const lanes = (by: Parameters<typeof lanesOf>[2]) =>
    lanesOf(work, work.work, by).map(
      ({ name, tickets }) => `${name}: ${ids(tickets).join(" ")}`,
    );

  it("should hold every ticket once, and leave out the ones with nothing in them", () => {
    expect(lanes("none")).toEqual(["All items: t3 t4 t6"]);
    expect(lanes("epic")).toEqual(["Pay by card: t3", "No epic: t4 t6"]);
    expect(lanes("priority")).toEqual(["Urgent: t4", "Medium: t3 t6"]);
    expect(lanes("label")).toEqual([
      "bank: t6",
      "checkout: t3",
      "No label: t4",
    ]);
  });

  it("should give a ticket what the lane stands for", () => {
    expect(changeForLane(code, refunds.id, "epic")).toEqual([
      { name: "epic", value: refunds.id },
    ]);
    expect(changeForLane(code, "none", "epic")).toEqual([
      { name: "epic", value: null },
    ]);
    expect(changeForLane(code, cards.id, "epic")).toEqual([]);
    expect(changeForLane(total, "low", "priority")).toEqual([
      { name: "priority", value: "low" },
    ]);
    expect(changeForLane(code, "label:bank", "label")).toEqual([
      { name: "labels", value: ["bank"] },
    ]);
    expect(changeForLane(total, "none", "label")).toEqual([]);
  });

  it("should not take a label for the lane without one", () => {
    const none = ticket(7, "Odd", { labels: ["none"] });
    expect(
      lanesOf(work, [none, total], "label").map(({ name }) => name),
    ).toEqual(["none", "No label"]);
  });
});

describe("a move", () => {
  it("should go before the one that stands there, and behind the last one at the end", () => {
    expect(spotIn(work, work.work, "t6", 0)).toEqual({ beforeId: "t3" });
    expect(spotIn(work, work.work, "t3", 2)).toEqual({ beforeId: null });
    // The end of a part is not the end of all.
    expect(spotIn(work, [code, total], "t6", 2)).toEqual({ beforeId: "t5" });
  });

  it("should be none where nothing changes", () => {
    expect(spotIn(work, work.work, "t4", 1)).toBeNull();
    const target = { id: "x", tickets: work.work, change: () => [] };
    expect(moveInto(work, target, "t4", 1)).toBeUndefined();
    expect(moveInto(work, target, "gone", 1)).toBeUndefined();
  });

  it("should be on screen as the core will make it", () => {
    expect(
      withProperties(code, [
        { name: "column", value: "done" },
        { name: "epic", value: null },
        { name: "sprint", value: null },
        { name: "points", value: 3 },
      ]),
    ).toEqual({
      ...code,
      columnId: "done",
      parentId: null,
      sprintId: null,
      points: 3,
    });
    const three = [code, total, receipt];
    expect(ids(withSpot(three, "t6", { beforeId: "t3" }))).toEqual([
      "t6",
      "t3",
      "t4",
    ]);
    expect(ids(withSpot(three, "t3", { beforeId: null }))).toEqual([
      "t4",
      "t6",
      "t3",
    ]);
    expect(ids(withTicket(three, { ...receipt, place: "i0" }))).toEqual([
      "t6",
      "t3",
      "t4",
    ]);
  });
});

describe("the key of a tracker", () => {
  it("should come from its name", () => {
    expect(keyFor("Payments")).toBe("PAY");
    expect(keyFor("What about orders")).toBe("WAO");
    expect(keyFor("Élan vital")).toBe("ELA");
    expect(keyFor("3D prints")).toBe("DP");
    expect(keyFor("")).toBe("");
  });

  it("should have two to six letters and digits, a letter first", () => {
    expect(cleanKey("1pay-ments!")).toBe("PAYMEN");
    expect(["PA", "PAY2", "PAYMEN"].every(isKey)).toBe(true);
    expect(["P", "2PAY", "pay", "PAYMENT"].some(isKey)).toBe(false);
  });
});
