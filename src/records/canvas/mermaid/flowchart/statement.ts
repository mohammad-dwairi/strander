import { DiagramError, type TextLine, wordsOf } from '@components/diagram-text'
import type { LineEnd } from '@ipc/types/line-end'
import type { Shape } from '@ipc/types/shape'
import type { DiagramBuilder } from '../diagram'
import { brackets, named } from './shapes'

const idAtStart = /^[\p{L}\p{N}_]+(?:[-.](?![-.])[\p{L}\p{N}_]+)*/u

/** A line whose words, if it has any, stand after it between bars. */
const closedLink = /^([<xo])?(~{3,}|-{2,}[->]|-{2,}[xo](?=\s)|={2,}[=>]|={2,}[xo](?=\s)|-\.+-(?:>|[xo](?=\s))?)/

/** A line that is open for its words, and what closes it after them. */
const openLink = /^([<xo])?(--|==|-\.)([^|]+?)(-{2,}[->xo]?|={2,}[=>xo]?|\.+-[>xo]?)(?=[\s\p{L}\p{N}_|]|$)/u

/** Reads the parts and the lines of a statement from its left to its right. */
export class Statement {
  #rest: string
  readonly #line: number
  readonly #diagram: DiagramBuilder
  readonly #group?: string

  constructor({ text, number }: TextLine, diagram: DiagramBuilder, group?: string) {
    this.#rest = text
    this.#line = number
    this.#diagram = diagram
    this.#group = group
  }

  read() {
    let from = this.#parts()
    while (this.#rest) {
      const link = this.#link()
      const to = this.#parts()
      if (link) {
        for (const one of from) {
          for (const other of to) {
            this.#diagram.relate({ from: one, to: other, ...link }, this.#line)
          }
        }
      }
      from = to
    }
  }

  #take(length: number) {
    const taken = this.#rest.slice(0, length)
    this.#rest = this.#rest.slice(length).trimStart()
    return taken
  }

  #fail(reason: string): never {
    throw new DiagramError(this.#line, reason)
  }

  /** One part, or more of them with `&` between. */
  #parts() {
    const ids = [this.#part()]
    while (this.#rest.startsWith('&')) {
      this.#take(1)
      ids.push(this.#part())
    }
    return ids
  }

  #part() {
    const [id] = idAtStart.exec(this.#rest) ?? []
    if (!id) {
      this.#fail(
        this.#rest
          ? `there should be the name of a part before “${this.#rest.slice(0, 30)}”.`
          : 'a line leads to nothing.'
      )
    }
    this.#rest = this.#rest.slice(id.length)
    const more = this.#shape()
    this.#rest = this.#rest.replace(/^:::[\w-]+/, '').trimStart()
    this.#diagram.part(id, { ...more, group: this.#group }, this.#line)
    return id
  }

  #shape(): { shape?: Shape; name?: string } {
    if (this.#rest.startsWith('@{')) {
      const end = this.#rest.indexOf('}')
      if (end < 0) {
        this.#fail('a “}” is missing.')
      }
      const inner = this.#take(end + 1).slice(2, -1)
      const value = (key: string) => new RegExp(`\\b${key}:\\s*("[^"]*"|[^,]+)`).exec(inner)?.[1]
      const shape = value('shape')?.replaceAll('"', '').trim()
      const label = value('label')
      return {
        ...(shape && { shape: named[shape] ?? 'process' }),
        ...(label && { name: wordsOf(label) })
      }
    }
    const opening = brackets.filter(([open]) => this.#rest.startsWith(open))
    if (opening.length === 0) {
      return {}
    }
    const found = opening.flatMap(([open, close, shape]) => {
      const inner = this.#rest.slice(open.length)
      // Words in quotes can have brackets of their own.
      const quoted = /^\s*"[^"]*"\s*/.exec(inner)?.[0].length ?? 0
      const end = inner.indexOf(close, quoted)
      return end < 0
        ? []
        : [
            {
              shape,
              inner: inner.slice(0, end),
              length: open.length + end + close.length
            }
          ]
    })
    // The longest bracket that is closed, and of two that open alike the one that is closed first.
    const [open] = opening[0]
    const same = found.filter((_, index) => opening[index]?.[0] === open)
    const [best] = (same.length > 0 ? same : found).toSorted((a, b) => a.length - b.length)
    if (!best) {
      this.#fail(`“${this.#rest.slice(0, 30)}” is not closed.`)
    }
    this.#rest = this.#rest.slice(best.length)
    return { shape: best.shape, name: wordsOf(best.inner) }
  }

  /** The line to the next part, or null for one that is there for the layout alone. */
  #link() {
    const closed = closedLink.exec(this.#rest)
    const open = closed ? null : openLink.exec(this.#rest)
    const match = closed ?? open
    if (!match) {
      return this.#fail(`“${this.#rest.slice(0, 30)}” is no line to a part.`)
    }
    this.#take(match[0].length)
    const [, start, first] = match
    let label = open ? wordsOf(open[3]) : ''
    if (this.#rest.startsWith('|')) {
      const end = this.#rest.indexOf('|', 1)
      if (end < 0) {
        this.#fail('a “|” is missing after the words of a line.')
      }
      label = wordsOf(this.#take(end + 1).slice(1, -1))
    }
    if (first.startsWith('~')) {
      return null
    }
    const last = open ? open[4] : first
    const end = (has: boolean): LineEnd => (has ? 'arrow' : 'none')
    return {
      fromEnd: end(start === '<'),
      toEnd: end(last.endsWith('>')),
      style: first.startsWith('-.') ? ('dashed' as const) : ('solid' as const),
      label
    }
  }
}
