import { DiagramError, type TextLine, wordsOf } from '@components/diagram-text'
import type { Shape } from '@ipc/types/shape'
import { DiagramBuilder, directionFrom, type LineReader, type Most, readLines } from './diagram'

const NAME = '([\\p{L}\\p{N}_]+(?:-(?!-)[\\p{L}\\p{N}_]+)*)'

const change = new RegExp(
  `^(?:\\[\\*\\]|${NAME})(?::::\\w+)?\\s*-->\\s*(?:\\[\\*\\]|${NAME})(?::::\\w+)?\\s*(?::\\s*(.*))?$`,
  'u'
)

const kinds: Readonly<Record<string, Shape>> = {
  choice: 'decision',
  fork: 'fork',
  join: 'fork'
}

export const readStates = (_header: string, lines: readonly TextLine[], most: Most) => {
  const diagram = new DiagramBuilder(most)
  const open: string[] = []
  let note: { id: string; line: number; words: string[] } | undefined
  let notes = 0

  const named = (id: string, line: number) => {
    const group = open.at(-1)
    if (!diagram.has(id)) {
      diagram.part(id, { shape: 'state', group }, line)
    }
    return id
  }
  /** The dot where the states of what is open begin or end. */
  const dot = (shape: 'start' | 'end', line: number) => {
    const group = open.at(-1)
    const id = `${shape} of ${group ?? ''}`
    diagram.part(id, { shape, name: '', group }, line)
    return id
  }
  const addNote = (about: string, words: string, line: number) => {
    const id = `note ${++notes}`
    diagram.part(id, { shape: 'note', name: wordsOf(words), group: open.at(-1) }, line)
    diagram.relate({ from: id, to: named(about, line), style: 'dashed' }, line)
  }

  const readWithinNote: LineReader = ({ number, text }) => {
    if (!note) {
      return false
    }
    if (/^end note$/.test(text)) {
      addNote(note.id, note.words.join('\n'), number)
      note = undefined
    } else {
      note.words.push(text)
    }
    return true
  }

  // Two dashes part what goes on at the same time, which the lines say already.
  const readIgnored: LineReader = ({ text }) =>
    text === '--' || /^(classDef|class|style|hide|scale|acc\w+)\b/.test(text)

  const readClosing: LineReader = ({ number, text }) => {
    if (text !== '}') {
      return false
    }
    if (!open.pop()) {
      throw new DiagramError(number, '“}” closes no state.')
    }
    return true
  }

  const readDirection: LineReader = ({ text }) => {
    const [, way] = /^direction\s+(\w+)$/.exec(text) ?? []
    if (way && open.length === 0) {
      diagram.direction = directionFrom(way) ?? diagram.direction
    }
    return way !== undefined
  }

  const readNote: LineReader = ({ number, text }) => {
    const [, about, words] = /^note\s+(?:left|right)\s+of\s+(\S+)\s*(?::\s*(.*))?$/.exec(text) ?? []
    if (!about) {
      return false
    }
    if (words) {
      addNote(about, words, number)
    } else {
      note = { id: about, line: number, words: [] }
    }
    return true
  }

  const readChange: LineReader = ({ number, text }) => {
    const changed = change.exec(text)
    if (!changed) {
      return false
    }
    const [, from, to, label] = changed
    diagram.relate(
      {
        from: from ? named(from, number) : dot('start', number),
        to: to ? named(to, number) : dot('end', number),
        toEnd: 'arrow',
        label: wordsOf(label ?? '')
      },
      number
    )
    return true
  }

  const readDeclared: LineReader = ({ number, text }) => {
    const [, title, alias, kind, opens] =
      /^state\s+(?:("[^"]*")\s+as\s+)?([^\s{<]+)\s*(?:<<(\w+)>>)?\s*(\{)?$/.exec(text) ?? []
    if (!alias) {
      return false
    }
    if (opens) {
      diagram.group(alias, title ? wordsOf(title) : alias, number, open.at(-1))
      open.push(alias)
      return true
    }
    named(alias, number)
    if (title) {
      diagram.part(alias, { name: wordsOf(title) })
    }
    if (kind) {
      diagram.part(alias, { shape: kinds[kind] ?? 'state', name: '' })
    }
    return true
  }

  const readState: LineReader = ({ number, text }) => {
    const [, id, description] = new RegExp(`^${NAME}(?:\\s*:\\s*(.+))?$`, 'u').exec(text) ?? []
    if (!id) {
      return false
    }
    named(id, number)
    if (description) {
      diagram.part(id, { name: wordsOf(description) })
    }
    return true
  }

  readLines(
    lines,
    [readWithinNote, readIgnored, readClosing, readDirection, readNote, readChange, readDeclared, readState],
    'no state and no change of one.'
  )
  if (note) {
    throw new DiagramError(note.line, 'a note has no “end note”.')
  }
  if (open.length > 0) {
    throw new DiagramError(lines.at(-1)?.number ?? 1, `the state “${open.at(-1)}” has no “}”.`)
  }
  return diagram.build()
}
