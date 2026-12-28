import type { TicketProperty } from "../../../ipc/types/ticket-property";
import type { TicketSummary } from "../../../ipc/types/ticket-summary";
import type { TicketTask, Work } from "../../../records/tracker";

/** How many tickets of a list are drawn at first, and with each press on "Show more". */
export const STEP = 50;

export interface ViewProps {
  readonly work: Work;
  /** What the person looks for is in all of these. */
  readonly tickets: readonly TicketSummary[];
  readonly today: string;
  /** The ticket that is open beside the view. */
  readonly openId?: string;
  readonly onTask: (id: string, task: TicketTask) => void;
  /** Makes a ticket, and says whether it could. */
  readonly onCreate: (
    title: string,
    properties: readonly TicketProperty[],
  ) => Promise<boolean>;
  readonly onOpen: (id: string) => void;
  readonly onOpenTab: (id: string) => void;
  readonly onDelete: (ticket: TicketSummary) => void;
}
