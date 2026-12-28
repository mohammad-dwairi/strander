import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandError } from "../../../ipc/types/command-error";
import type { Ticket } from "../../../ipc/types/ticket";
import type { TicketChange } from "../../../ipc/types/ticket-change";
import { createTicketWritings, REST } from "../ticket-writings";

const id = "t1";

const tracker = { workspaceId: "w", projectId: "p", id: "tracker" };

const ticket = (title: string, revision = 1, description = ""): Ticket => ({
  summary: {
    id,
    number: 1,
    revision,
    kind: "task",
    title,
    parentId: null,
    columnId: "c",
    sprintId: null,
    priority: "medium",
    labels: [],
    points: null,
    due: null,
    colour: null,
    place: "i1",
    criteriaDone: 0,
    criteriaCount: 0,
    commentCount: 0,
    linkCount: 0,
    pullRequests: [],
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T08:00:00Z",
  },
  description,
  criteria: [],
  comments: [],
  attachments: [],
  linked: [],
});

let saves: {
  readonly change: TicketChange;
  readonly answer: (ticket: Ticket) => void;
  readonly refuse: (error: CommandError) => void;
}[];

let elsewhere: Ticket;

let writings: ReturnType<typeof createTicketWritings>;

const sent = () =>
  saves.map(({ change: { revision, text } }) => [revision, text.title]);

const rest = (time = REST) => vi.advanceTimersByTimeAsync(time);

const refusal = (code: string): CommandError => ({
  kind: "user",
  code,
  message: "",
});

beforeEach(() => {
  vi.useFakeTimers();
  saves = [];
  writings = createTicketWritings({
    read: () => Promise.resolve(elsewhere),
    save: (change) =>
      new Promise((answer, refuse) => saves.push({ change, answer, refuse })),
  });
  writings.open(tracker, ticket("Ask"));
});

afterEach(() => void vi.useRealTimers());

describe("a ticket that is written", () => {
  it("should be saved once the person rests, one save after another", async () => {
    writings.change(id, { title: "Ask f" });
    await rest(REST - 1);
    writings.change(id, { title: "Ask for" });
    await rest();
    writings.change(id, { title: "Ask for it" });
    await rest();
    expect(sent()).toEqual([[1, "Ask for"]]);
    saves[0].answer(ticket("Ask for", 2));
    await rest(0);
    expect(sent()).toEqual([
      [1, "Ask for"],
      [2, "Ask for it"],
    ]);
  });

  it("should keep its last title when that is cleared", async () => {
    writings.change(id, { title: " " });
    await rest();
    expect(saves).toEqual([]);
  });

  it("should end once it is saved, and stay when it could not be", async () => {
    writings.change(id, { description: "Every time" });
    writings.end(id);
    saves[0].refuse(refusal("records.damaged"));
    await rest(0);
    expect(writings.all().get(id)?.draft.description).toBe("Every time");

    writings.end(id);
    saves[1].answer(ticket("Ask", 2, "Every time"));
    await rest(0);
    expect(writings.all().size).toBe(0);
  });

  it("should write over a change from elsewhere only when it is asked to", async () => {
    writings.change(id, { title: "Mine" });
    await rest();
    saves[0].refuse(refusal("ticket.changed"));
    await rest(0);
    writings.change(id, { title: "Mine too" });
    await rest();
    expect(saves).toHaveLength(1);

    elsewhere = ticket("Theirs", 5);
    void writings.retry(id);
    await rest(0);
    expect(sent()[1]).toEqual([5, "Mine too"]);
  });

  it("should take a later revision while nothing is typed", () => {
    writings.open(tracker, ticket("Theirs", 2));
    expect(writings.all().get(id)?.draft.title).toBe("Theirs");
    writings.change(id, { title: "Mine" });
    writings.open(tracker, ticket("Theirs again", 3));
    expect(writings.all().get(id)?.draft.title).toBe("Mine");
  });

  it("should be dropped with its project, and never be saved after that", async () => {
    writings.change(id, { title: "Mine" });
    writings.drop("p");
    await rest();
    expect(saves).toEqual([]);
    expect(writings.all().size).toBe(0);
  });

  it("should keep a comment that was not sent", () => {
    writings.comment(id, "Not yet");
    expect(writings.comments().get(id)).toBe("Not yet");
    writings.comment(id, "");
    expect(writings.comments().size).toBe(0);
  });
});
