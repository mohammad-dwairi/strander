import type { Mark } from '@components/lists'

/** How much of a text stands before the first word that was found in it. */
const BEFORE = 24

/** Where the words that a person looks for are in a text, which has them in any order. */
export const marksOf = (text: string, sought: string): readonly Mark[] => {
  const lower = text.toLowerCase()
  // In a few languages a small letter is longer, and then its place is not that in the text.
  if (lower.length !== text.length) {
    return []
  }
  const marks: Mark[] = []
  for (const word of new Set(sought.toLowerCase().split(/\s+/))) {
    for (let at = word ? lower.indexOf(word) : -1; at >= 0; at = lower.indexOf(word, at + word.length)) {
      marks.push([at, at + word.length])
    }
  }
  marks.sort(([a], [b]) => a - b)
  // Two words can share letters.
  return marks.reduce<Mark[]>((all, [from, to]) => {
    const last = all.at(-1)
    if (last && from <= last[1]) {
      all[all.length - 1] = [last[0], Math.max(last[1], to)]
    } else {
      all.push([from, to])
    }
    return all
  }, [])
}

/** The part of an excerpt that shows what was found where only its start is seen. */
export const startNear = (excerpt: string, sought: string) => {
  const at = marksOf(excerpt, sought).at(0)?.[0] ?? 0
  if (at <= BEFORE) {
    return excerpt
  }
  const space = excerpt.lastIndexOf(' ', at - BEFORE)
  const start = space < 0 ? excerpt.indexOf(' ') + 1 : space + 1
  return start > 0 && start <= at ? `…${excerpt.slice(start)}` : excerpt
}
