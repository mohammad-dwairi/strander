import { DiagramError, type TextLine, wordsOf } from '@components/diagram-text'
import type { LineEnd } from '@ipc/types/line-end'
import { DiagramBuilder, directionFrom, type LineReader, type Most, readLines } from './diagram'

const NAME = '(`[^`]+`|[\\p{L}\\p{N}_]+(?:-(?!-)[\\p{L}\\p{N}_]+)*(?:~[^\\s]+~)?)'

const relation = new RegExp(
  `^${NAME}\\s*(?:"([^"]*)"\\s*)?(<\\||[*<]|o(?=[-.])|\\(\\))?(--|\\.\\.)(\\|>|[*>]|o(?=[\\s"])|\\(\\))?\\s*(?:"([^"]*)"\\s*)?${NAME}\\s*(?::\\s*(.*))?$`,
  'u'
)

const declaration = new RegExp(
  `^class\\s+${NAME}\\s*(?:\\[(.*?)\\])?\\s*(?::::[\\w-]+)?\\s*(?:<<([^>]+)>>)?\\s*(\\{)?\\s*(\\})?$`,
  'u'
)

const member = new RegExp(`^${NAME}\\s*:\\s*(.+)$`, 'u')

const ends: Readonly<Record<string, LineEnd>> = {
  '<|': 'triangle',
  '|>': 'triangle',
  '*': 'diamond',
  o: 'hollowDiamond',
  '<': 'open',
  '>': 'open'
}

const endOf = (sign?: string) => (sign && ends[sign]) || 'none'

/** `List~String~` is `List<String>`. */
const generic = (text: string) => text.replace(/~([^~]*)~/g, '<$1>')

const plain = (name: string) => name.replaceAll('`', '')

export const readClasses = (_header: string, lines: readonly TextLine[], most: Most) => {
  const diagram = new DiagramBuilder(most)
  /** What is open: the rows of a class, or a namespace. */
  let open: { readonly id: string; readonly line: number } | undefined
  let space: string | undefined
  let notes = 0

  const named = (name: string, line: number) => {
    const id = plain(name)
    if (!diagram.has(id)) {
      diagram.part(id, { shape: 'class', name: generic(id), group: space }, line)
    } else if (space) {
      diagram.part(id, { group: space }, line)
    }
    return id
  }
  const add = (id: string, text: string, line: number) => {
    const [, stereotype] = /^<<\s*(.+?)\s*>>$/.exec(text) ?? []
    if (stereotype) {
      return diagram.part(id, { stereotype })
    }
    // The signs at its end say that it is static or abstract by how it is drawn.
    const row = generic(wordsOf(text)).replace(/[$*]$/, '')
    if (row) {
      diagram.row(id, row.includes('(') ? 'methods' : 'fields', row, line)
    }
  }

  const readWithinClass: LineReader = ({ number, text }) => {
    if (!open) {
      return false
    }
    if (text === '}') {
      open = undefined
    } else {
      add(open.id, text, number)
    }
    return true
  }

  const readEndOfSpace: LineReader = ({ text }) => {
    const isEnd = text === '}' && space !== undefined
    if (isEnd) {
      space = undefined
    }
    return isEnd
  }

  const readIgnored: LineReader = ({ text }) => /^(style|classDef|cssClass|click|link|callback|acc\w+)\b/.test(text)

  const readDirection: LineReader = ({ text }) => {
    const [, way] = /^direction\s+(\w+)$/.exec(text) ?? []
    if (way) {
      diagram.direction = directionFrom(way) ?? diagram.direction
    }
    return way !== undefined
  }

  const readSpace: LineReader = ({ number, text }) => {
    const [, within] = /^namespace\s+(\S+)\s*\{$/.exec(text) ?? []
    if (!within) {
      return false
    }
    space = `namespace ${within}`
    diagram.group(space, within, number)
    return true
  }

  const readNote: LineReader = ({ number, text }) => {
    const [, noted, words] = /^note\s+(?:for\s+(\S+)\s+)?(".*")$/.exec(text) ?? []
    if (!words) {
      return false
    }
    const id = `note ${++notes}`
    diagram.part(id, { shape: 'note', name: wordsOf(words) }, number)
    if (noted) {
      diagram.relate({ from: id, to: named(noted, number), style: 'dashed' }, number)
    }
    return true
  }

  const readDeclared: LineReader = ({ number, text }) => {
    const declared = declaration.exec(text)
    if (!declared) {
      return false
    }
    const [, name, label, stereotype, opens, closes] = declared
    const id = named(name, number)
    if (label) {
      diagram.part(id, { name: wordsOf(label) })
    }
    if (stereotype) {
      diagram.part(id, { stereotype: stereotype.trim() })
    }
    if (opens && !closes) {
      open = { id, line: number }
    }
    return true
  }

  const readStereotype: LineReader = ({ number, text }) => {
    const [, stereotype, of] = /^<<(.+?)>>\s*(\S+)$/.exec(text) ?? []
    if (!stereotype) {
      return false
    }
    diagram.part(named(of, number), { stereotype: stereotype.trim() })
    return true
  }

  const readRelation: LineReader = ({ number, text }) => {
    const related = relation.exec(text)
    if (!related) {
      return false
    }
    const [, from, fromLabel, left, line, right, toLabel, to, label] = related
    diagram.relate(
      {
        from: named(from, number),
        to: named(to, number),
        fromEnd: endOf(left),
        toEnd: endOf(right),
        style: line === '..' ? 'dashed' : 'solid',
        label: wordsOf(label ?? ''),
        fromLabel,
        toLabel
      },
      number
    )
    return true
  }

  const readMember: LineReader = ({ number, text }) => {
    const [, owner, row] = member.exec(text) ?? []
    if (!owner) {
      return false
    }
    add(named(owner, number), row, number)
    return true
  }

  readLines(
    lines,
    [
      readWithinClass,
      readEndOfSpace,
      readIgnored,
      readDirection,
      readSpace,
      readNote,
      readDeclared,
      readStereotype,
      readRelation,
      readMember
    ],
    'no class, no row of one and no relation.'
  )
  if (open) {
    throw new DiagramError(open.line, `the class “${open.id}” has no “}”.`)
  }
  return diagram.build()
}
