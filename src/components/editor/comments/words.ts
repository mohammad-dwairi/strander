import type { Node } from 'prosemirror-model'

/** Words of a text as they are read, with what stands before and after them. */
export interface Words {
  readonly said: string
  readonly before: string
  readonly after: string
}

/** How much is kept of what stands around words, and of the words themselves. */
const AROUND = 100

const LONGEST = 2000

interface Flat {
  readonly text: string
  /** The place in the document of each letter of the text. */
  readonly places: readonly number[]
}

/** The text of a document as one string, with a line for each block. */
export const flatten = (doc: Node): Flat => {
  let text = ''
  const places: number[] = []
  doc.descendants((block, at) => {
    if (!block.isTextblock) {
      return true
    }
    if (text) {
      text += '\n'
      places.push(at)
    }
    block.descendants((node, within) => {
      const said = node.isText ? node.text! : node.isLeaf ? '\n' : ''
      for (let index = 0; index < said.length; index += 1) {
        places.push(at + 1 + within + index)
      }
      text += said
    })
    return false
  })
  return { text, places }
}

/** The words between two places of a document, or nothing when there are none. */
export const wordsBetween = (doc: Node, from: number, to: number): Words | undefined => {
  const { text, places } = flatten(doc)
  const index = (place: number) => {
    const found = places.findIndex((one) => one >= place)
    return found < 0 ? text.length : found
  }
  const [start, end] = [index(from), index(to)]
  const said = text.slice(start, end).slice(0, LONGEST).trim()
  return said
    ? {
        said,
        before: text.slice(Math.max(0, start - AROUND), start).trim(),
        after: text.slice(end, end + AROUND).trim()
      }
    : undefined
}

/** How many letters two texts have in common from their starts on. */
const common = (one: string, other: string) => {
  let count = 0
  while (count < one.length && one[count] === other[count]) {
    count += 1
  }
  return count
}

const reversed = (text: string) => [...text].reverse().join('')

/**
 * Where words are in a text by now: where most of what stood around them still does, when they are there more than once.
 * Nothing when nobody finds them any more.
 */
export const findWords = (
  { text, places }: Flat,
  { said, before, after }: Words
): { readonly from: number; readonly to: number } | undefined => {
  let best: { readonly at: number; readonly score: number } | undefined
  for (let at = text.indexOf(said); said && at >= 0; at = text.indexOf(said, at + 1)) {
    const end = at + said.length
    const score =
      common(reversed(before), reversed(text.slice(Math.max(0, at - AROUND), at).trimEnd())) +
      common(after, text.slice(end, end + AROUND).trimStart())
    if (!best || score > best.score) {
      best = { at, score }
    }
  }
  return best && { from: places[best.at], to: places[best.at + said.length - 1] + 1 }
}
