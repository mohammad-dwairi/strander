import { DiagramError, linesOf, type TextLine, withoutFence, wordsOf } from '../source'

export type Head = 'arrow' | 'open' | 'cross' | 'none'

export type Step =
  | {
      readonly is: 'message'
      readonly from: string
      readonly to: string
      readonly text: string
      readonly isDashed: boolean
      readonly head: Head
      readonly isTwoWay: boolean
    }
  | {
      readonly is: 'note'
      readonly from: string
      readonly to: string
      readonly place: 'over' | 'left' | 'right'
      readonly text: string
    }
  | { readonly is: 'open'; readonly kind: string; readonly text: string }
  | { readonly is: 'else'; readonly text: string }
  | { readonly is: 'close' }
  | { readonly is: 'activate' | 'deactivate'; readonly who: string }

export interface Participant {
  readonly name: string
  readonly isActor: boolean
}

/** The most messages and other steps that are drawn. */
const MOST_STEPS = 500

const MOST_PARTICIPANTS = 50

const arrows: Readonly<Record<string, { readonly isDashed: boolean; readonly head: Head }>> = {
  '->>': { isDashed: false, head: 'arrow' },
  '-->>': { isDashed: true, head: 'arrow' },
  '->': { isDashed: false, head: 'none' },
  '-->': { isDashed: true, head: 'none' },
  '-)': { isDashed: false, head: 'open' },
  '--)': { isDashed: true, head: 'open' },
  '-x': { isDashed: false, head: 'cross' },
  '--x': { isDashed: true, head: 'cross' }
}

const message = /^([^:]+?)\s*(<<)?(--?>>|--?>|--?\)|--?x)\s*([+-])?\s*([^:]+?)\s*(?::\s*(.*))?$/

/** What reads one kind of line, and says whether the line was of that kind. */
type LineReader = (line: TextLine) => boolean

export const read = (text: string) => {
  const [header, ...lines] = linesOf(withoutFence(text))
  if (header?.text !== 'sequenceDiagram') {
    throw new DiagramError(1, 'a sequence begins with “sequenceDiagram”.')
  }
  const participants = new Map<string, Participant>()
  const steps: Step[] = []
  /** What each `end` closes: a frame, or a box around participants, which is not drawn. */
  const open: ('frame' | 'box')[] = []
  let isNumbered = false
  let count = 0
  const who = (id: string, line: number) => {
    const name = id.trim()
    if (!participants.has(name)) {
      if (participants.size >= MOST_PARTICIPANTS) {
        throw new DiagramError(line, `there are more than ${MOST_PARTICIPANTS} participants.`)
      }
      participants.set(name, { name, isActor: false })
    }
    return name
  }

  const readIgnored: LineReader = ({ text }) => /^(title|acc\w+|links?|properties|destroy)\b/.test(text)

  const readNumbering: LineReader = ({ text }) => {
    const isNumbering = /^autonumber\b/.test(text)
    isNumbered ||= isNumbering
    return isNumbering
  }

  const readParticipant: LineReader = ({ number, text }) => {
    const [, kind, id, name] = /^(?:create\s+)?(participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/.exec(text) ?? []
    if (!kind) {
      return false
    }
    who(id, number)
    participants.set(id.trim(), {
      name: wordsOf(name ?? id),
      isActor: kind === 'actor'
    })
    return true
  }

  const readBox: LineReader = ({ text }) => {
    const isBox = /^box\b/.test(text)
    if (isBox) {
      open.push('box')
    }
    return isBox
  }

  const readFrame: LineReader = ({ text }) => {
    const [, frame, label] = /^(loop|alt|opt|par|critical|break|rect)\b\s*(.*)$/.exec(text) ?? []
    if (!frame) {
      return false
    }
    // A coloured ground says nothing, and every diagram here has one look.
    if (frame === 'rect') {
      open.push('box')
    } else {
      open.push('frame')
      steps.push({ is: 'open', kind: frame, text: wordsOf(label) })
    }
    return true
  }

  const readElse: LineReader = ({ text }) => {
    const [, other] = /^(?:else|and|option)\b\s*(.*)$/.exec(text) ?? []
    if (other === undefined) {
      return false
    }
    steps.push({ is: 'else', text: wordsOf(other) })
    return true
  }

  const readEnd: LineReader = ({ number, text }) => {
    if (text !== 'end') {
      return false
    }
    const closed = open.pop()
    if (!closed) {
      throw new DiagramError(number, '“end” closes nothing.')
    }
    if (closed === 'frame') {
      steps.push({ is: 'close' })
    }
    return true
  }

  const readActivation: LineReader = ({ number, text }) => {
    const [, change, active] = /^(activate|deactivate)\s+(.+)$/.exec(text) ?? []
    if (!change) {
      return false
    }
    steps.push({
      is: change as 'activate' | 'deactivate',
      who: who(active, number)
    })
    return true
  }

  const readNote: LineReader = ({ number, text }) => {
    const [, place, about, until, words] =
      /^note\s+(over|left of|right of)\s+([^:,]+)(?:,\s*([^:]+))?:\s*(.*)$/i.exec(text) ?? []
    if (!place) {
      return false
    }
    steps.push({
      is: 'note',
      place: place.toLowerCase().split(' ')[0] as 'over' | 'left' | 'right',
      from: who(about, number),
      to: who(until ?? about, number),
      text: wordsOf(words)
    })
    return true
  }

  const readMessage: LineReader = ({ number, text }) => {
    const [, from, back, arrow, sign, to, says] = message.exec(text) ?? []
    if (!arrow) {
      return false
    }
    count++
    const sent = wordsOf(says ?? '')
    const own = { from: who(from, number), to: who(to, number) }
    steps.push({
      is: 'message',
      ...own,
      ...arrows[arrow],
      isTwoWay: back !== undefined,
      text: isNumbered ? `${count}. ${sent}` : sent
    })
    if (sign === '+') {
      steps.push({ is: 'activate', who: own.to })
    }
    if (sign === '-') {
      steps.push({ is: 'deactivate', who: own.from })
    }
    return true
  }

  // The first one that knows a line has it. A message comes last, because nearly every line could be one.
  const readers = [
    readIgnored,
    readNumbering,
    readParticipant,
    readBox,
    readFrame,
    readElse,
    readEnd,
    readActivation,
    readNote,
    readMessage
  ]
  for (const line of lines) {
    if (steps.length > MOST_STEPS) {
      throw new DiagramError(line.number, `there are more than ${MOST_STEPS} steps.`)
    }
    if (!readers.some((readLine) => readLine(line))) {
      throw new DiagramError(line.number, `“${line.text.slice(0, 40)}” is no message and no note.`)
    }
  }
  if (open.length > 0) {
    throw new DiagramError(
      lines.at(-1)?.number ?? 1,
      `“end” is missing ${open.length === 1 ? 'once' : `${open.length} times`}.`
    )
  }
  if (participants.size === 0) {
    throw new DiagramError(1, 'there is nothing in this diagram.')
  }
  return { participants, steps }
}
