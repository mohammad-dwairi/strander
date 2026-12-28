import type { QueryClient } from "@tanstack/react-query";
import type { Board } from "../../../ipc/types/board";
import type { SprintDetails } from "../../../ipc/types/sprint-details";
import type { Ticket } from "../../../ipc/types/ticket";
import type { TicketProperty } from "../../../ipc/types/ticket-property";
import type { TicketSpot } from "../../../ipc/types/ticket-spot";
import type { TicketStart } from "../../../ipc/types/ticket-start";
import type { Tracker } from "../../../ipc/types/tracker";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { noteSaved } from "../../saving";
import { withTicket } from "../work";

export const listKey = (workspaceId: string, projectId: string) => [
  "trackers",
  workspaceId,
  projectId,
];

export const boardKey = ({ id }: TrackerAt) => ["board", id];

const ticketsKey = ({ id }: TrackerAt) => ["ticket", id];

export const ticketKey = (at: TrackerAt, id: string) => [...ticketsKey(at), id];

export const linkedKey = (projectId: string) => ["linked-tickets", projectId];

/** Reads again what other views say of a tracker after something in it was changed. */
export function readAround(cache: QueryClient, at: TrackerAt) {
  noteSaved(cache, at.workspaceId);
  void cache.invalidateQueries({
    queryKey: listKey(at.workspaceId, at.projectId),
  });
  void cache.invalidateQueries({ queryKey: linkedKey(at.projectId) });
}

/** Reads everything of a tracker again. */
export const readAll = (cache: QueryClient, at: TrackerAt) =>
  Promise.all([
    cache.invalidateQueries({ queryKey: boardKey(at) }),
    cache.invalidateQueries({ queryKey: ticketsKey(at) }),
  ]);

/** Writes a ticket that the core answered with into what is read already. A read under way can be older than it. */
export async function write(cache: QueryClient, at: TrackerAt, ticket: Ticket) {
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

/** What a person does with an attached file. */
export interface AttachmentTask {
  readonly do: "open" | "save" | "delete";
  readonly id: string;
}

/** Writes a tracker that the core answered with, and reads its board again, which can have another sprint. */
export async function writeTracker(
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
