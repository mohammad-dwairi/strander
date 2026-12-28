import type { TicketTask } from "../../../../records/tracker";

export type Run = (task: TicketTask) => Promise<boolean>;
