import { columnsOf } from './columns'
import type { SequenceDrawing } from './drawing'
import { LOOP, widest } from './measures'
import { read, type Step } from './read-sequence'
import { rowsOf } from './rows'

/** How many frames are in each other at most. */
const depthOf = (steps: readonly Step[]) =>
  steps.reduce(
    (most, step) => {
      const now = most.now + Number(step.is === 'open') - Number(step.is === 'close')
      return { now, most: Math.max(most.most, now) }
    },
    { now: 0, most: 0 }
  ).most

/** Reads a sequence and gives everything in it its place: who takes part from left to right, and what happens downwards. */
export const drawSequence = (text: string): SequenceDrawing => {
  const { participants, steps } = read(text)
  const depth = depthOf(steps)
  const edge = depth * 10 + (depth > 0 ? 16 : 1)
  const columns = columnsOf(participants, steps, edge)
  const head = Math.max(...columns.participants.map(({ height }) => height)) + 1
  const { active, frames, messages, notes, bottom } = rowsOf(steps, { ...columns, depth, top: head + 14 })
  const ends = [
    columns.right + edge,
    ...frames.map(({ x, width }) => x + width + 2),
    ...notes.map(({ x, width }) => x + width + 2),
    ...messages.map(({ from, isLoop, lines }) => (isLoop ? from + LOOP.x + widest(lines) + 12 : 0))
  ]
  return {
    width: Math.ceil(Math.max(...ends)),
    height: Math.ceil(bottom + 14),
    head,
    participants: columns.participants,
    // The one that began last lies on the others.
    active: active.toSorted((a, b) => a.x - b.x),
    frames: frames.toReversed(),
    messages,
    notes
  }
}
