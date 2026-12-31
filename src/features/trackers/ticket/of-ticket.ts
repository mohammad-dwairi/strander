import type { TicketBodyProps } from './body'

export type OfTicket = Omit<TicketBodyProps, 'isBeside' | 'properties' | 'links'>
