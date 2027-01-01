import { diff } from '@codemirror/merge'

/** Lines of a text from one to right before another, counted from 0. None are between two lines. */
export interface Lines {
  readonly from: number
  readonly to: number
}

/** Lines that one text has in the place of those of another. */
export interface Hunk {
  readonly was: Lines
  readonly is: Lines
}

/** A letter for each line, the same for the same lines, so that two texts are compared line by line. */
const letters = () => {
  const known = new Map<string, string>()
  return (lines: readonly string[]) =>
    lines
      .map((line) => {
        // Past the halves that two letters are made of.
        const code = known.size < 0xd800 ? known.size : known.size + 0x800
        const letter = known.get(line) ?? String.fromCharCode(code)
        known.set(line, letter)
        return letter
      })
      .join('')
}

export const linesOf = (text: string) => text.split('\n')

/** The lines that changed from one text to another. */
export const hunksOf = (was: readonly string[], is: readonly string[]): Hunk[] => {
  const lettersOf = letters()
  return diff(lettersOf(was), lettersOf(is)).map(({ fromA, toA, fromB, toB }) => ({
    was: { from: fromA, to: toA },
    is: { from: fromB, to: toB }
  }))
}

export const cut = (lines: readonly string[], { from, to }: Lines) => lines.slice(from, to).join('\n')
