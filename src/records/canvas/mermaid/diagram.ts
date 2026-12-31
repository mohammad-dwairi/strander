import { v7 as newId } from 'uuid'

import { DiagramError, type TextLine } from '@components/diagram-text'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { LineEnd } from '@ipc/types/line-end'
import type { LineStyle } from '@ipc/types/line-style'
import type { Shape } from '@ipc/types/shape'
import { type Direction, laidOut } from '../layout'
import { fitted } from '../shapes'
import { emptyShape, firstSize, lineBetween, longest, MOST_EDGES, MOST_NODES, MOST_ROWS, type Parts } from '../state'

/** How much a diagram can have, and what it is drawn on, for whoever has more. */
export interface Most {
  readonly parts: number
  readonly lines: number
  readonly place: string
}

/** So many groups can be within each other. The layout takes seconds over a hundred. */
const MOST_DEPTH = 20

export const onCanvas: Most = {
  parts: MOST_NODES,
  lines: MOST_EDGES,
  place: 'a canvas'
}

interface Part {
  readonly shape: Shape
  readonly name: string
  readonly stereotype: string
  readonly fields: readonly string[]
  readonly methods: readonly string[]
  readonly group?: string
}

interface Group {
  readonly name: string
  readonly parent?: string
}

export interface Relation {
  readonly from: string
  readonly to: string
  readonly fromEnd?: LineEnd
  readonly toEnd?: LineEnd
  readonly style?: LineStyle
  readonly label?: string
  readonly fromLabel?: string
  readonly toLabel?: string
}

/** Collects what a text says of a diagram, by the names that it uses, and makes a canvas of it. */
export class DiagramBuilder {
  direction: Direction = 'TB'
  readonly #parts = new Map<string, Part>()
  readonly #groups = new Map<string, Group>()
  readonly #relations: Relation[] = []

  constructor(private readonly most: Most) {}

  has(id: string) {
    return this.#parts.has(id) || this.#groups.has(id)
  }

  /** Adds a part, or says more of one that is there. */
  part(id: string, more: Partial<Part> = {}, line = 1) {
    const before = this.#parts.get(id)
    if (!before) {
      this.#needRoom(line)
    }
    const part = { ...emptyShape('process'), name: id, ...before, ...more }
    this.#parts.set(id, {
      ...part,
      name: part.name.slice(0, longest.name),
      stereotype: part.stereotype.slice(0, longest.stereotype),
      // A part is in the first group that names it.
      group: before?.group ?? more.group
    })
  }

  row(id: string, kind: 'fields' | 'methods', row: string, line: number) {
    const rows = this.#parts.get(id)![kind]
    if (rows.length >= MOST_ROWS) {
      throw new DiagramError(line, `“${id}” has more than ${MOST_ROWS} rows.`)
    }
    this.part(id, { [kind]: [...rows, row.slice(0, longest.row)] })
  }

  group(id: string, name: string, line: number, parent?: string) {
    if (!this.#groups.has(id)) {
      this.#needRoom(line)
    }
    let depth = 1
    for (let around = parent; around; around = this.#groups.get(around)?.parent) {
      if (around === id) {
        throw new DiagramError(line, `“${name.slice(0, 40)}” cannot be within itself.`)
      }
      if (++depth > MOST_DEPTH) {
        throw new DiagramError(line, `there are more than ${MOST_DEPTH} groups within each other.`)
      }
    }
    this.#groups.set(id, { name: name.slice(0, longest.label), parent })
  }

  relate(relation: Relation, line: number) {
    if (this.#relations.length >= this.most.lines) {
      throw new DiagramError(line, `${this.most.place} has room for ${this.most.lines} lines at most.`)
    }
    this.#relations.push(relation)
  }

  #needRoom(line: number) {
    if (this.#parts.size + this.#groups.size >= this.most.parts) {
      throw new DiagramError(line, `${this.most.place} has room for ${this.most.parts} parts at most.`)
    }
  }

  /** The diagram on a board, laid out, with its upper left corner anywhere. */
  build(): Parts {
    // A group can be named before the text says that it is one.
    const parts = [...this.#parts].filter(([id]) => !this.#groups.has(id))
    if (parts.length === 0) {
      throw new DiagramError(1, 'there is nothing in this diagram.')
    }
    const ids = new Map([...this.#groups.keys(), ...parts.map(([id]) => id)].map((id) => [id, newId()]))
    const parents = new Map<string, string | undefined>()
    const nodes: CanvasNode[] = []
    // A group that has nothing in it says nothing.
    const full = new Set<string>()
    for (const [, { group }] of parts) {
      for (let around = group; around && !full.has(around); around = this.#groups.get(around)?.parent) {
        full.add(around)
      }
    }
    for (const [id, { name, parent }] of this.#groups) {
      if (!full.has(id)) {
        ids.delete(id)
        continue
      }
      const own = ids.get(id)!
      parents.set(own, parent && ids.get(parent))
      nodes.push({
        type: 'group',
        id: own,
        x: 0,
        y: 0,
        ...firstSize.group,
        colour: null,
        label: name
      })
    }
    for (const [id, part] of parts) {
      const { shape, name, stereotype, fields, methods, group } = part
      const own = ids.get(id)!
      parents.set(own, group && ids.get(group))
      const words = {
        shape,
        name,
        stereotype,
        fields: [...fields],
        methods: [...methods]
      }
      nodes.push({
        type: 'shape',
        id: own,
        x: 0,
        y: 0,
        ...fitted(words),
        colour: null,
        ...words
      })
    }
    const edges = this.#relations.flatMap((relation): CanvasEdge[] => {
      const from = ids.get(relation.from)
      const to = ids.get(relation.to)
      if (!from || !to) {
        return []
      }
      return [
        {
          ...lineBetween(newId(), [from, 'bottom'], [to, 'top']),
          fromEnd: relation.fromEnd ?? 'none',
          toEnd: relation.toEnd ?? 'none',
          style: relation.style ?? 'solid',
          label: (relation.label ?? '').slice(0, longest.label),
          fromLabel: (relation.fromLabel ?? '').slice(0, longest.endLabel),
          toLabel: (relation.toLabel ?? '').slice(0, longest.endLabel)
        }
      ]
    })
    return laidOut({ nodes, edges }, parents, this.direction)
  }
}

/** What reads one kind of line, and says whether the line was of that kind. */
export type LineReader = (line: TextLine) => boolean

/** Gives each line to the first reader that knows it, and says of one that none knows what it is not. */
export const readLines = (lines: readonly TextLine[], readers: readonly LineReader[], isNot: string) => {
  for (const line of lines) {
    if (!readers.some((read) => read(line))) {
      throw new DiagramError(line.number, `“${line.text.slice(0, 40)}” is ${isNot}`)
    }
  }
}

/** The direction that a word of Mermaid says. */
export const directionFrom = (word: string): Direction | undefined => {
  if (word === 'TD') {
    return 'TB'
  }
  return ['TB', 'BT', 'LR', 'RL'].find((one) => one === word) as Direction | undefined
}

/** Reads which way a diagram goes. What a part of it says of itself is known, and does nothing. */
export const directionReader =
  (diagram: DiagramBuilder, isOfAll = () => true): LineReader =>
  ({ text }) => {
    const [, way] = /^direction\s+(\w+)$/.exec(text) ?? []
    if (way && isOfAll()) {
      diagram.direction = directionFrom(way) ?? diagram.direction
    }
    return way !== undefined
  }
