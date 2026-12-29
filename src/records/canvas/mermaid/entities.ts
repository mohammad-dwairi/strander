import { DiagramError, type TextLine, wordsOf } from '@components/diagram-text'
import type { LineEnd } from '@ipc/types/line-end'
import { DiagramBuilder, directionFrom, type LineReader, type Most, readLines } from './diagram'

const NAME = '("[^"]+"|[\\p{L}\\p{N}_]+(?:-(?!-)[\\p{L}\\p{N}_]+)*)'

const relation = new RegExp(
  `^${NAME}\\s*(\\|o|\\|\\||\\}o|\\}\\|)(--|\\.\\.)(o\\||\\|\\||o\\{|\\|\\{)\\s*${NAME}\\s*(?::\\s*(.*))?$`,
  'u'
)

const table = new RegExp(`^${NAME}\\s*(?:\\[(.*?)\\])?\\s*(\\{)?\\s*(\\})?$`, 'u')

const ends: Readonly<Record<string, LineEnd>> = {
  '||': 'one',
  '|o': 'zeroOrOne',
  'o|': 'zeroOrOne',
  '}|': 'oneOrMore',
  '|{': 'oneOrMore',
  '}o': 'zeroOrMore',
  'o{': 'zeroOrMore'
}

export const readEntities = (_header: string, lines: readonly TextLine[], most: Most) => {
  const diagram = new DiagramBuilder(most)
  let open: { readonly id: string; readonly line: number } | undefined
  const named = (name: string, line: number) => {
    const id = wordsOf(name)
    if (!diagram.has(id)) {
      diagram.part(id, { shape: 'entity' }, line)
    }
    return id
  }

  const readWithinTable: LineReader = ({ number, text }) => {
    if (!open) {
      return false
    }
    if (text === '}') {
      open = undefined
      return true
    }
    const [, type, name, keys] =
      /^(\S+)\s+(\S+)\s*((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*)?\s*(?:"[^"]*")?$/.exec(text) ?? []
    if (!type) {
      throw new DiagramError(number, `“${text.slice(0, 40)}” is no column: write its type, then its name.`)
    }
    const row = `${name}: ${type}${keys ? `  ${keys.replace(/\s*,\s*/g, ', ')}` : ''}`
    diagram.row(open.id, 'fields', row, number)
    return true
  }

  const readIgnored: LineReader = ({ text }) => /^(style|classDef|class|acc\w+)\b/.test(text)

  const readDirection: LineReader = ({ text }) => {
    const [, way] = /^direction\s+(\w+)$/.exec(text) ?? []
    if (way) {
      diagram.direction = directionFrom(way) ?? diagram.direction
    }
    return way !== undefined
  }

  const readRelation: LineReader = ({ number, text }) => {
    const related = relation.exec(text)
    if (!related) {
      return false
    }
    const [, from, left, line, right, to, label] = related
    diagram.relate(
      {
        from: named(from, number),
        to: named(to, number),
        fromEnd: ends[left],
        toEnd: ends[right],
        style: line === '..' ? 'dashed' : 'solid',
        label: wordsOf(label ?? '')
      },
      number
    )
    return true
  }

  const readTable: LineReader = ({ number, text }) => {
    const [, name, alias, opens, closes] = table.exec(text) ?? []
    if (!name) {
      return false
    }
    const id = named(name, number)
    if (alias) {
      diagram.part(id, { name: wordsOf(alias) })
    }
    if (opens && !closes) {
      open = { id, line: number }
    }
    return true
  }

  readLines(lines, [readWithinTable, readIgnored, readDirection, readRelation, readTable], 'no table and no relation.')
  if (open) {
    throw new DiagramError(open.line, `the table “${open.id}” has no “}”.`)
  }
  return diagram.build()
}
