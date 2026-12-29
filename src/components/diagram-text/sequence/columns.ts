import { LINE, linesIn } from '../text-size'
import type { DrawnParticipant } from './drawing'
import { LOOP, MOST_WIDTH, PAD, widest } from './measures'
import type { Participant, Step } from './read-sequence'

/** What a step needs between two participants, or beside one. */
interface Span {
  readonly step: Extract<Step, { readonly is: 'message' | 'note' }>
  readonly from: number
  readonly to: number
  readonly width: number
}

const headOf = ({ name, isActor }: Participant): Omit<DrawnParticipant, 'x'> => {
  const lines = linesIn(name, 160)
  return {
    lines,
    isActor,
    width: Math.max(96, widest(lines) + 32),
    height: lines.length * LINE + (isActor ? 46 : 18)
  }
}

const spansOf = (steps: readonly Step[], at: ReadonlyMap<string, number>): readonly Span[] =>
  steps.flatMap((step) => {
    if (step.is !== 'message' && step.is !== 'note') {
      return []
    }
    const [from, to] = [at.get(step.from)!, at.get(step.to)!]
    const width = widest(linesIn(step.text, MOST_WIDTH))
    return [{ step, from: Math.min(from, to), to: Math.max(from, to), width }]
  })

/** The room between two neighbours, and beside the first and the last one. */
const roomOf = (widths: readonly number[]) => {
  const gaps = widths.slice(1).map((width, index) => (width + widths[index]) / 2 + 28)
  const room = { gaps, before: widths[0] / 2, after: widths.at(-1)! / 2 }
  /** Makes the room between two of them as wide as something there. */
  const need = (from: number, to: number, width: number) => {
    const there = gaps.slice(from, to).reduce((sum, gap) => sum + gap, 0)
    const missing = (width - there) / (to - from)
    if (missing > 0) {
      for (let index = from; index < to; index++) {
        gaps[index] += missing
      }
    }
  }
  const beside = (index: number, side: 'left' | 'right', width: number) => {
    if (side === 'right' && index < gaps.length) {
      need(index, index + 1, width)
    } else if (side === 'left' && index > 0) {
      need(index - 1, index, width)
    } else if (side === 'right') {
      room.after = Math.max(room.after, width)
    } else {
      room.before = Math.max(room.before, width)
    }
  }
  return { room, need, beside }
}

/** Gives everybody who takes part a place, from left to right, with room for what is between them. */
export const columnsOf = (participants: ReadonlyMap<string, Participant>, steps: readonly Step[], edge: number) => {
  const at = new Map([...participants.keys()].map((id, index) => [id, index]))
  const heads = [...participants.values()].map(headOf)
  const { room, need, beside } = roomOf(heads.map(({ width }) => width))
  // The short ones first, because their room serves the long ones too.
  for (const { step, from, to, width } of spansOf(steps, at).toSorted((a, b) => a.to - a.from - (b.to - b.from))) {
    if (step.is === 'message') {
      if (from === to) {
        beside(from, 'right', LOOP.x + width + 24)
      } else {
        need(from, to, width + 36)
      }
    } else if (step.place !== 'over') {
      beside(from, step.place, width + 2 * PAD + 24)
    } else if (from === to) {
      beside(from, 'left', width / 2 + PAD + 16)
      beside(from, 'right', width / 2 + PAD + 16)
    } else {
      need(from, to, width)
    }
  }
  const xs = [edge + room.before]
  for (const gap of room.gaps) {
    xs.push(xs.at(-1)! + gap)
  }
  return {
    participants: heads.map((head, index) => ({ ...head, x: xs[index] })),
    xOf: (id: string) => xs[at.get(id)!],
    first: xs[0],
    right: xs.at(-1)! + room.after
  }
}
