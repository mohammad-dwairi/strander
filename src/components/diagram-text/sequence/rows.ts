import { LINE, linesIn, widthOf } from '../text-size'
import type { DrawnActivity, DrawnFrame, DrawnMessage, DrawnNote } from './drawing'
import { HALF_BAR, LOOP, MOST_WIDTH, PAD, TAB, widest } from './measures'
import type { Step } from './read-sequence'

type StepOf<K extends Step['is']> = Extract<Step, { readonly is: K }>

/** A frame whose end has not come yet. */
interface OpenFrame {
  readonly kind: string
  readonly text: string
  readonly y: number
  readonly level: number
  readonly parts: { y: number; text: string }[]
  from: number
  to: number
}

export interface RowOptions {
  /** Where the line of somebody is. */
  readonly xOf: (id: string) => number
  /** The line of the first one, around which a frame without anything in it goes. */
  readonly first: number
  /** How many frames are in each other at most. */
  readonly depth: number
  readonly top: number
}

/** Gives everything that happens a place, one after another downwards. */
export const rowsOf = (steps: readonly Step[], { xOf, first, depth, top }: RowOptions) => {
  let y = top
  const active: DrawnActivity[] = []
  const busy = new Map<string, { x: number; from: number }[]>()
  const messages: DrawnMessage[] = []
  const notes: DrawnNote[] = []
  const frames: DrawnFrame[] = []
  const open: OpenFrame[] = []
  /** Every frame that is open goes around what is drawn in it. */
  const reach = (from: number, to: number) => {
    for (const frame of open) {
      frame.from = Math.min(frame.from, from)
      frame.to = Math.max(frame.to, to)
    }
  }

  const addMessage = ({ text, isDashed, head, isTwoWay, ...ends }: StepOf<'message'>) => {
    const lines = text ? linesIn(text, MOST_WIDTH) : []
    const from = xOf(ends.from)
    const to = xOf(ends.to)
    const isLoop = from === to
    y += lines.length * LINE + 6
    messages.push({ from, to, y, isLoop, lines, isDashed, head, isTwoWay })
    if (isLoop) {
      reach(from - 20, from + LOOP.x + widest(lines) + 20)
    } else {
      reach(Math.min(from, to) - 20, Math.max(from, to) + 20)
    }
    y += isLoop ? LOOP.y + 12 : 14
  }
  const addNote = ({ text, place, ...step }: StepOf<'note'>) => {
    const lines = linesIn(text, MOST_WIDTH)
    const ends = [xOf(step.from), xOf(step.to)]
    const [from, to] = [Math.min(...ends), Math.max(...ends)]
    const own = widest(lines) + 2 * PAD
    const width = place === 'over' && from !== to ? Math.max(own, to - from + 40) : own
    const x = { left: from - 14 - width, right: from + 14, over: (from + to - width) / 2 }[place]
    const height = lines.length * LINE + 14
    notes.push({ x, y: y + 4, width, height, lines })
    reach(x - 10, x + width + 10)
    y += height + 16
  }
  const closeFrame = () => {
    const { kind, text, parts, level, from, to, y: start } = open.pop()!
    const isEmpty = from > to
    const inner = 10 * (depth - level - 1)
    const x = (isEmpty ? first - 20 : from) - inner
    const end = (isEmpty ? first + 60 : to) + inner
    const words = [widthOf(kind) + widthOf(text) + 50, ...parts.map(({ text }) => widthOf(text) + 40)]
    const width = Math.max(end - x, ...words)
    frames.push({ kind, text, parts, x, y: start, width, height: y + 2 - start })
    reach(x, x + width)
    y += 14
  }
  const activate = (who: string) => {
    const own = busy.get(who) ?? []
    own.push({ x: xOf(who) + own.length * HALF_BAR, from: y - 14 })
    busy.set(who, own)
  }
  const deactivate = (who: string) => {
    const last = busy.get(who)?.pop()
    if (last) {
      active.push({ ...last, to: Math.max(y - 14, last.from + 8) })
    }
  }

  for (const step of steps) {
    switch (step.is) {
      case 'message':
        addMessage(step)
        break
      case 'note':
        addNote(step)
        break
      case 'open':
        open.push({
          kind: step.kind,
          text: step.text,
          y: y + 4,
          level: open.length,
          parts: [],
          from: Infinity,
          to: -Infinity
        })
        y += TAB + 12
        break
      case 'else':
        open.at(-1)?.parts.push({ y: y + 6, text: step.text })
        y += TAB + 10
        break
      case 'close':
        closeFrame()
        break
      case 'activate':
        activate(step.who)
        break
      case 'deactivate':
        deactivate(step.who)
        break
    }
  }
  // Who is still busy at the end is so until there.
  active.push(...[...busy.values()].flat().map((one) => ({ ...one, to: y })))
  return { active, messages, notes, frames, bottom: y }
}
