import { DiagramError, type TextLine, wordsOf } from '@components/diagram-text'
import { DiagramBuilder, directionFrom, type Most } from '../diagram'
import { Statement } from './statement'

/** What says how something looks or acts and not what it is. A diagram of Strander has one look, and nothing in it acts. */
const ignored = /^(style|classDef|class|click|linkStyle|accTitle|accDescr|direction)\b/

/** Splits a line at each `;` that is not in quotes. */
const statementsOf = (text: string) => text.match(/(?:"[^"]*"|[^;"]|")+/g)?.map((part) => part.trim()) ?? []

export const readFlowchart = (header: string, lines: readonly TextLine[], most: Most) => {
  const diagram = new DiagramBuilder(most)
  diagram.direction = directionFrom(header.split(/\s+/)[1] ?? '') ?? 'TB'
  const open: string[] = []

  const openGroup = (head: string, number: number) => {
    const [, id, title] = /^([^\s["]+)\s*\[([^]*)\]$/.exec(head) ?? []
    const own = id ?? (wordsOf(head) || `subgraph ${number}`)
    diagram.group(own, wordsOf(title ?? head), number, open.at(-1))
    open.push(own)
  }
  const closeGroup = (number: number) => {
    if (!open.pop()) {
      throw new DiagramError(number, '“end” closes no subgraph.')
    }
  }
  const read = ({ number, text }: TextLine) => {
    if (!text || ignored.test(text)) {
      return
    }
    if (/^end$/i.test(text)) {
      return closeGroup(number)
    }
    const [, head] = /^subgraph\b\s*(.*)$/.exec(text) ?? []
    if (head === undefined) {
      new Statement({ number, text }, diagram, open.at(-1)).read()
    } else {
      openGroup(head, number)
    }
  }

  for (const { number, text: whole } of lines) {
    statementsOf(whole).forEach((text) => read({ number, text }))
  }
  if (open.length > 0) {
    throw new DiagramError(lines.at(-1)?.number ?? 1, `the subgraph “${open.at(-1)}” has no “end”.`)
  }
  return diagram.build()
}
