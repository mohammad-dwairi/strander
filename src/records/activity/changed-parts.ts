import { newSentences } from '@components/sentences'
import type { TextStates } from '@ipc/types/text-states'
import type { TourCode } from '@ipc/types/tour-code'
import { textWord } from '@records/item'
import { canvasParts, nodesOf, text } from './canvas-parts'
import type { Part } from './part'

const partsOf = (states: TextStates, which: 'before' | 'after'): Part[] => {
  if (states.of === 'ticket') {
    const { title, description } = states[which]
    return [text('Title', title), text('Description', description)]
  }
  const { title, content } = states[which]
  const name = text('Name', title)
  switch (content.kind) {
    case 'canvas':
      return [name, ...canvasParts(content, nodesOf(states))]
    case 'page':
      return [
        name,
        {
          name: 'HTML',
          rowsName: 'lines',
          rows: content.html.split('\n').filter((line) => line.trim())
        }
      ]
    case 'tour':
      return [
        name,
        text('Full picture', content.text),
        ...content.steps.map((step, at) =>
          text(`Step ${at + 1}`, [step.title, step.code && whereIs(step.code), step.text].filter(Boolean).join('\n\n'))
        )
      ]
    default:
      return [name, text(textWord, content.text)]
  }
}

/** The file of a step of a tour, with its lines. */
const whereIs = ({ file, lines }: TourCode) =>
  !lines
    ? file
    : lines.from === lines.to
      ? `${file}, line ${lines.from}`
      : `${file}, lines ${lines.from} to ${lines.to}`

export interface Row {
  readonly text: string
  /** Whether the other state is without it. */
  readonly isChanged: boolean
}

/** The most rows of which each is compared with each. Of more than these, all count as changed. */
const MOST = 400

/** How many rows two lists have in common at their start. */
const sameAtStart = (before: readonly string[], after: readonly string[]) => {
  const differs = before.findIndex((row, at) => row !== after[at])
  return differs < 0 ? before.length : differs
}

const sameAtEnd = (before: readonly string[], after: readonly string[]) =>
  sameAtStart(before.toReversed(), after.toReversed())

/** The places of the rows that are in both lists in the same order, as many as there can be. */
const pairsIn = (before: readonly string[], after: readonly string[]) => {
  if (before.length > MOST || after.length > MOST) {
    return []
  }
  const longest = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0))
  for (let one = before.length - 1; one >= 0; one -= 1) {
    for (let other = after.length - 1; other >= 0; other -= 1) {
      longest[one][other] =
        before[one] === after[other]
          ? longest[one + 1][other + 1] + 1
          : Math.max(longest[one + 1][other], longest[one][other + 1])
    }
  }
  const pairs: (readonly [number, number])[] = []
  let [one, other] = [0, 0]
  while (one < before.length && other < after.length) {
    if (before[one] === after[other]) {
      pairs.push([one++, other++])
    } else if (longest[one + 1][other] >= longest[one][other + 1]) {
      one += 1
    } else {
      other += 1
    }
  }
  return pairs
}

/** Which rows of two lists are in both, in the same order. */
const compare = (before: readonly string[], after: readonly string[]) => {
  const start = sameAtStart(before, after)
  const end = sameAtEnd(before.slice(start), after.slice(start))
  const [beforeEnd, afterEnd] = [before.length - end, after.length - end]
  const kept = { before: new Set<number>(), after: new Set<number>() }
  for (let at = 0; at < start; at += 1) {
    kept.before.add(at)
    kept.after.add(at)
  }
  for (const [one, other] of pairsIn(before.slice(start, beforeEnd), after.slice(start, afterEnd))) {
    kept.before.add(start + one)
    kept.after.add(start + other)
  }
  for (let at = 0; at < end; at += 1) {
    kept.before.add(beforeEnd + at)
    kept.after.add(afterEnd + at)
  }
  const rows = (texts: readonly string[], kept: ReadonlySet<number>): Row[] =>
    texts.map((text, at) => ({ text, isChanged: !kept.has(at) }))
  return {
    before: rows(before, kept.before),
    after: rows(after, kept.after)
  }
}

export interface ChangedPart {
  readonly name: string
  readonly rowsName: string
  readonly before: readonly Row[]
  readonly after: readonly Row[]
}

/** The parts that say something else after a change, each with what it said before. */
export const changedParts = (states: TextStates): ChangedPart[] => {
  const after = partsOf(states, 'after')
  return partsOf(states, 'before').flatMap(({ name, rowsName, rows }, at) => {
    const now = after[at]?.rows ?? []
    const compared = compare(rows, now)
    return [...compared.before, ...compared.after].some((row) => row.isChanged) ? [{ name, rowsName, ...compared }] : []
  })
}

/** The letters of every sentence that a change put into each part, by the name of the part. */
export const addedBy = (states: TextStates) =>
  new Map(
    changedParts(states).map(({ name, before, after }) => {
      const words = (rows: readonly Row[]) => rows.map(({ text }) => text).join('\n\n')
      return [name, newSentences(words(before), words(after))] as const
    })
  )
