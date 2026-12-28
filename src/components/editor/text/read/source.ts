import type { Node as Syntax } from 'mdast'

/** A block that has more in it than the editor can hold. It is kept whole as it was written. */
export class NoPlace extends Error {}

/** A text as it was written, with the places of what the parser found in it. */
export interface Source {
  readonly end: (node: Syntax) => number
  readonly written: (node: Syntax) => string
  /** Text as it was written. The lines of one inside a list or a quote start with signs that are not its own. */
  readonly asWritten: (node: Syntax, isInside: boolean) => string
  /** The start of a block with the blanks before it, which can say what it is. */
  readonly startOfLines: (node: Syntax) => number
}

export const sourceOf = (text: string): Source => {
  const start = (node: Syntax) => node.position!.start.offset!
  const end = (node: Syntax) => node.position!.end.offset!
  const written = (node: Syntax) => text.slice(start(node), end(node))
  return {
    end,
    written,
    asWritten: (node, isInside) => {
      const source = written(node)
      if (isInside && source.includes('\n')) {
        throw new NoPlace()
      }
      return source
    },
    startOfLines: (node) => {
      const line = text.lastIndexOf('\n', start(node) - 1) + 1
      return text.slice(line, start(node)).trim() ? start(node) : line
    }
  }
}
