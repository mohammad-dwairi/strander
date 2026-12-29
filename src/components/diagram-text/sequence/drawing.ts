import type { Head } from './read-sequence'

export interface DrawnParticipant {
  readonly x: number
  readonly width: number
  readonly lines: readonly string[]
  readonly isActor: boolean
  /** The height of its box, which stands at the lower edge of the row. */
  readonly height: number
}

/** A stretch of time in which somebody is busy. */
export interface DrawnActivity {
  readonly x: number
  readonly from: number
  readonly to: number
}

interface DrawnBox {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface DrawnFrame extends DrawnBox {
  readonly kind: string
  readonly text: string
  readonly parts: readonly { readonly y: number; readonly text: string }[]
}

export interface DrawnMessage {
  readonly from: number
  readonly to: number
  readonly y: number
  /** Whether somebody sends it to themselves. */
  readonly isLoop: boolean
  readonly lines: readonly string[]
  readonly isDashed: boolean
  readonly head: Head
  readonly isTwoWay: boolean
}

export interface DrawnNote extends DrawnBox {
  readonly lines: readonly string[]
}

/** A sequence with the place of everything in it. */
export interface SequenceDrawing {
  readonly width: number
  readonly height: number
  readonly participants: readonly DrawnParticipant[]
  /** The height of the row of participants. */
  readonly head: number
  readonly active: readonly DrawnActivity[]
  readonly frames: readonly DrawnFrame[]
  readonly messages: readonly DrawnMessage[]
  readonly notes: readonly DrawnNote[]
}
