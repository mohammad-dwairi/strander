import {
  type QueryClient,
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { v7 as newId } from "uuid";
import { call } from "../../ipc/commands";
import type { AttachedFiles } from "../../ipc/types/AttachedFiles";
import type { Board } from "../../ipc/types/Board";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { ColumnName } from "../../ipc/types/ColumnName";
import type { CommandError } from "../../ipc/types/CommandError";
import type { NewTracker } from "../../ipc/types/NewTracker";
import type { Ticket } from "../../ipc/types/Ticket";
import type { TicketDeletion } from "../../ipc/types/TicketDeletion";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import type { TicketSpot } from "../../ipc/types/TicketSpot";
import type { TicketStart } from "../../ipc/types/TicketStart";
import type { SprintDetails } from "../../ipc/types/SprintDetails";
import type { Tracker } from "../../ipc/types/Tracker";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import type { TrackerChange } from "../../ipc/types/TrackerChange";
import type { TrackerDeletion } from "../../ipc/types/TrackerDeletion";
import { noteSaved } from "../lastSaved";
import { createTicketWritings } from "./ticketWritings";
import {
  type Work,
  workOf,
  withProperties,
  withSpot,
  withTicket,
} from "./work";

const listKey = (workspaceId: string, projectId: string) => [
  "trackers",
  workspaceId,
  projectId,
];
const boardKey = ({ id }: TrackerAt) => ["board", id];
const ticketsKey = ({ id }: TrackerAt) => ["ticket", id];
const ticketKey = (at: TrackerAt, id: string) => [...ticketsKey(at), id];
const linkedKey = (projectId: string) => ["linked-tickets", projectId];

/** The trackers of a project. Nothing is read without one. */
export function useTrackers(workspaceId: string, projectId?: string) {
  return useQuery({
    queryKey: listKey(workspaceId, projectId ?? ""),
    queryFn: projectId
      ? () => call("list_trackers", { workspaceId, projectId })
      : skipToken,
  });
}

/** Everything that the views of some trackers show, by the ids of these. */
export function useWork(trackers: readonly TrackerAt[]) {
  return useQueries({
    queries: trackers.map((tracker) => ({
      queryKey: boardKey(tracker),
      queryFn: () => call("read_board", { tracker }),
    })),
    combine: combineBoards,
  });
}

/** What was made of a board, so that one that did not change is not looked through again. */
const works = new WeakMap<Board, Work>();

function combineBoards(
  boards: readonly {
    readonly data?: Board;
    readonly error: Error | CommandError | null;
    readonly refetch: () => unknown;
  }[],
) {
  const all = new Map<string, Work>();
  for (const { data } of boards) {
    if (!data) continue;
    const work = works.get(data) ?? workOf(data);
    works.set(data, work);
    all.set(data.tracker.id, work);
  }
  const failed = boards.find(({ error }) => error);
  return {
    works: all as ReadonlyMap<string, Work>,
    error: failed?.error as CommandError | undefined,
    onRetry: () => void failed?.refetch(),
  };
}

/** One ticket, whole. */
export function useTicket(tracker: TrackerAt, id: string) {
  return useQuery({
    queryKey: ticketKey(tracker, id),
    queryFn: () => call("read_ticket", { tracker, id }),
  });
}

/** The tickets that are linked to a plan, a document or a canvas. */
export function useLinkedTickets(
  workspaceId: string,
  projectId: string,
  itemId: string,
) {
  return useQuery({
    queryKey: [...linkedKey(projectId), itemId],
    queryFn: () =>
      call("list_linked_tickets", { workspaceId, projectId, itemId }),
  });
}

/** The tickets that are linked to a pull request. */
export function useTicketsOfPullRequest(
  codebase: CodebaseOfProject,
  number: number,
) {
  return useQuery({
    queryKey: [
      ...linkedKey(codebase.projectId),
      "pull-request",
      codebase.id,
      number,
    ],
    queryFn: () => call("list_tickets_of_pull_request", { codebase, number }),
  });
}

/** Links tickets of any tracker to a pull request, and takes such a link away. */
export function useLinkPullRequest(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  const { workspaceId, projectId } = codebase;
  const at = (id: string): TrackerAt => ({ workspaceId, projectId, id });
  const onSuccess = (ticket: Ticket, of: { readonly trackerId: string }) =>
    write(cache, at(of.trackerId), ticket);
  return {
    link: useMutation({
      mutationFn: (of: {
        readonly trackerId: string;
        readonly ticketId: string;
        readonly number: number;
      }) =>
        call("link_pull_request", {
          tracker: at(of.trackerId),
          ticketId: of.ticketId,
          id: newId(),
          codebase,
          number: of.number,
        }),
      onSuccess,
    }),
    unlink: useMutation({
      mutationFn: (of: {
        readonly trackerId: string;
        readonly ticketId: string;
        readonly id: string;
      }) =>
        call("unlink_pull_request", {
          tracker: at(of.trackerId),
          ticketId: of.ticketId,
          id: of.id,
        }),
      onSuccess,
    }),
  };
}

/** Reads again what other views say of a tracker after something in it was changed. */
function readAround(cache: QueryClient, at: TrackerAt) {
  noteSaved(cache, at.workspaceId);
  void cache.invalidateQueries({
    queryKey: listKey(at.workspaceId, at.projectId),
  });
  void cache.invalidateQueries({ queryKey: linkedKey(at.projectId) });
}

/** Reads everything of a tracker again. */
const readAll = (cache: QueryClient, at: TrackerAt) =>
  Promise.all([
    cache.invalidateQueries({ queryKey: boardKey(at) }),
    cache.invalidateQueries({ queryKey: ticketsKey(at) }),
  ]);

/** Writes a ticket that the core answered with into what is read already. A read under way can be older than it. */
async function write(cache: QueryClient, at: TrackerAt, ticket: Ticket) {
  const { summary } = ticket;
  await cache.cancelQueries({ queryKey: boardKey(at) });
  await cache.cancelQueries({ queryKey: ticketKey(at, summary.id) });
  cache.setQueryData(ticketKey(at, summary.id), ticket);
  cache.setQueryData<Board>(
    boardKey(at),
    (board) =>
      board && { ...board, tickets: [...withTicket(board.tickets, summary)] },
  );
  readAround(cache, at);
}

/** What a person does to one ticket. */
export type TicketTask =
  | {
      readonly do: "create";
      readonly start: TicketStart;
      readonly properties?: readonly TicketProperty[];
      readonly spot?: TicketSpot;
    }
  | {
      readonly do: "arrange";
      readonly properties?: readonly TicketProperty[];
      readonly spot?: TicketSpot | null;
    }
  | {
      readonly do: "add-criterion";
      readonly criterionId: string;
      readonly text: string;
    }
  | {
      readonly do: "change-criterion";
      readonly criterionId: string;
      readonly text: string;
      readonly isDone: boolean;
    }
  | { readonly do: "delete-criterion"; readonly criterionId: string }
  | {
      readonly do: "add-comment";
      readonly commentId: string;
      readonly text: string;
    }
  | {
      readonly do: "change-comment";
      readonly commentId: string;
      readonly revision: number;
      readonly text: string;
    }
  | {
      readonly do: "delete-comment";
      readonly commentId: string;
      readonly revision: number;
    }
  | {
      readonly do: "link";
      readonly itemId: string;
      readonly isLinked: boolean;
    }
  | { readonly do: "unlink-pull-request"; readonly linkId: string };

/** The end of the order of a tracker. */
const last: TicketSpot = { beforeId: null };

function send(tracker: TrackerAt, id: string, task: TicketTask) {
  const of = { tracker, ticketId: id };
  switch (task.do) {
    case "create":
      return call("create_ticket", {
        tracker,
        id,
        start: task.start,
        properties: [...(task.properties ?? [])],
        spot: task.spot ?? last,
      });
    case "arrange":
      return call("arrange_ticket", {
        tracker,
        id,
        properties: [...(task.properties ?? [])],
        spot: task.spot ?? null,
      });
    case "add-criterion":
      return call("add_criterion", {
        ...of,
        id: task.criterionId,
        text: task.text,
      });
    case "change-criterion":
      return call("change_criterion", {
        ...of,
        id: task.criterionId,
        text: task.text,
        isDone: task.isDone,
      });
    case "delete-criterion":
      return call("delete_criterion", { ...of, id: task.criterionId });
    case "add-comment":
      return call("add_comment", {
        ...of,
        id: task.commentId,
        text: task.text,
      });
    case "change-comment":
      return call("change_comment", {
        ...of,
        id: task.commentId,
        revision: task.revision,
        text: task.text,
      });
    case "delete-comment":
      return call("delete_comment", {
        ...of,
        id: task.commentId,
        revision: task.revision,
      });
    case "link":
      return call("link_ticket", {
        ...of,
        itemId: task.itemId,
        isLinked: task.isLinked,
      });
    case "unlink-pull-request":
      return call("unlink_pull_request", { ...of, id: task.linkId });
  }
}

/** Does something to a ticket. What only moves or changes a choice is on screen at once, and goes back after a refusal. */
export function useTicketTask(at: TrackerAt) {
  const cache = useQueryClient();
  const queryKey = boardKey(at);
  return useMutation({
    // One after another, so that the last one wins.
    scope: { id: `tracker-${at.id}` },
    mutationKey: ["ticket-task", at.id],
    mutationFn: ({ id, ...task }: TicketTask & { readonly id: string }) =>
      send(at, id, task),
    onMutate: async (task) => {
      if (task.do !== "arrange") return;
      await cache.cancelQueries({ queryKey });
      const { id, properties = [], spot } = task;
      cache.setQueryData<Board>(queryKey, (board) => {
        if (!board) return;
        const changed = board.tickets.map((ticket) =>
          ticket.id === id ? withProperties(ticket, properties) : ticket,
        );
        return {
          ...board,
          tickets: [...(spot ? withSpot(changed, id, spot) : changed)],
        };
      });
    },
    onSuccess: (ticket) => {
      cache.setQueryData(ticketKey(at, ticket.summary.id), ticket);
      // Until the last of them is made, its answer would put the ones after it back for a moment.
      if (cache.isMutating({ mutationKey: ["ticket-task", at.id] }) > 1) return;
      write(cache, at, ticket);
      // The answers that were passed over may have moved other tickets.
      void cache.invalidateQueries({ queryKey });
    },
    onError: () => readAll(cache, at),
  });
}

/**
 * Lets the person choose files and attaches them. It waits for nothing and holds nothing up, because the dialog can be open
 * for long.
 */
export function useAttach(tracker: TrackerAt, ticketId: string) {
  const cache = useQueryClient();
  return useMutation<AttachedFiles | null, CommandError>({
    mutationFn: () => call("attach_files", { tracker, ticketId }),
    onSuccess: (attached) => attached && write(cache, tracker, attached.ticket),
  });
}

/** What a person does with an attached file. */
export interface AttachmentTask {
  readonly do: "open" | "save" | "delete";
  readonly id: string;
}

export function useAttachmentTask(tracker: TrackerAt, ticketId: string) {
  const cache = useQueryClient();
  return useMutation<void, CommandError, AttachmentTask>({
    mutationFn: async ({ do: what, id }) => {
      const args = { tracker, ticketId, id };
      if (what === "open") await call("open_attachment", args);
      else if (what === "save") await call("save_attachment", args);
      else await write(cache, tracker, await call("delete_attachment", args));
    },
    onError: () => readAll(cache, tracker),
  });
}

/** Deletes a ticket for good. What was in it goes with it, so the tracker is read again. */
export function useDeleteTicket() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: TicketDeletion) => call("delete_ticket", deletion),
    onSuccess: (_, { tracker, id }) => {
      cache.removeQueries({ queryKey: ticketKey(tracker, id) });
      readAround(cache, tracker);
    },
    onSettled: (_, __, { tracker }) => readAll(cache, tracker),
  });
}

/** Creates a tracker. The caller keeps the id for another try, so that one intent makes one tracker. */
export function useCreateTracker() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (tracker: NewTracker) => call("create_tracker", tracker),
    onSuccess: async (_, { tracker: { workspaceId, projectId } }) => {
      noteSaved(cache, workspaceId);
      // It is gone to at once, so the list has to know it by then.
      await cache.invalidateQueries({
        queryKey: listKey(workspaceId, projectId),
      });
    },
  });
}

/** Writes a tracker that the core answered with, and reads its board again, which can have another sprint. */
async function writeTracker(
  cache: QueryClient,
  at: TrackerAt,
  tracker: Tracker,
) {
  const queryKey = boardKey(at);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Board>(
    queryKey,
    (board) => board && { ...board, tracker },
  );
  readAround(cache, at);
  await cache.invalidateQueries({ queryKey });
}

/** Gives a tracker another name, or turns its sprints on or off. */
export function useChangeTracker() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: TrackerChange) => call("change_tracker", change),
    onSuccess: (tracker, change) =>
      writeTracker(cache, change.tracker, tracker),
    onError: (_, { tracker }) => readAll(cache, tracker),
  });
}

export function useRenameColumn() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (name: ColumnName) => call("rename_column", name),
    onSuccess: (tracker, name) => writeTracker(cache, name.tracker, tracker),
    onError: (_, { tracker }) => readAll(cache, tracker),
  });
}

/** Deletes a tracker for good, with everything in it. */
export function useDeleteTracker() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: TrackerDeletion) => call("delete_tracker", deletion),
    onSuccess: (_, { tracker }) => readAround(cache, tracker),
    onError: (_, { tracker }) => readAll(cache, tracker),
  });
}

/** What a person does to a sprint. */
export type SprintTask =
  | { readonly do: "create"; readonly details: SprintDetails }
  | {
      readonly do: "change" | "start";
      readonly revision: number;
      readonly details: SprintDetails;
    }
  | {
      readonly do: "finish";
      /** The planned sprint that takes what is not done, or null for the backlog. */
      readonly nextId: string | null;
    }
  | { readonly do: "delete"; readonly revision: number };

/** Does something to a sprint, and reads the tracker again, because its tickets can be elsewhere then. */
export function useSprintTask(tracker: TrackerAt) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...task
    }: SprintTask & { readonly id: string }) => {
      const at = { tracker, id };
      switch (task.do) {
        case "create":
          return call("create_sprint", { ...at, details: task.details });
        case "change":
        case "start": {
          const { revision, details } = task;
          const command =
            task.do === "start" ? "start_sprint" : "change_sprint";
          return call(command, { ...at, revision, details });
        }
        case "finish":
          return call("finish_sprint", { ...at, nextId: task.nextId });
        case "delete":
          return call("delete_sprint", { ...at, revision: task.revision });
      }
    },
    onSuccess: () => readAround(cache, tracker),
    onSettled: () => readAll(cache, tracker),
  });
}

/** What is being written in tickets, which its views come and go without. */
export function useCreateTicketWritings() {
  const cache = useQueryClient();
  const [writings] = useState(() =>
    createTicketWritings({
      read: (tracker, id) => call("read_ticket", { tracker, id }),
      save: async (change) => {
        const ticket = await call("change_ticket", change);
        await write(cache, change.tracker, ticket);
        return ticket;
      },
    }),
  );
  return writings;
}

/** The places of the trackers of a project, the same as long as nothing about them changed. */
export function useTrackersAt(
  workspaceId: string,
  projectId: string | undefined,
  ids: readonly string[],
): readonly TrackerAt[] {
  const all = ids.join(" ");
  return useMemo(
    () =>
      projectId && all
        ? all.split(" ").map((id) => ({ workspaceId, projectId, id }))
        : [],
    [workspaceId, projectId, all],
  );
}
