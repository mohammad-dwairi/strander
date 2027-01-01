import type { TicketKind } from '@ipc/types/ticket-kind'

/** An item of a tracker, which can wait for an answer. */
export interface TicketOfQuestion {
  readonly id: string
  readonly trackerId: string
  /** Its key, such as "PAY-7". */
  readonly key: string
  readonly title: string
  readonly kind: TicketKind
  readonly isDone: boolean
}
