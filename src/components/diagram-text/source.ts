/** Why a text is no diagram, and the line of it that says so. */
export class DiagramError extends Error {
  constructor(
    readonly line: number,
    readonly reason: string
  ) {
    super(`Line ${line}: ${reason}`)
  }
}

/** A line of a text, without the blanks around it. */
export interface TextLine {
  readonly number: number
  readonly text: string
}

const entities: Readonly<Record<string, string>> = {
  quot: '"',
  amp: '&',
  lt: '<',
  gt: '>',
  nbsp: ' '
}

/** The words of a label, without its quotes and with the signs that Mermaid writes as codes. */
export const wordsOf = (label: string) => {
  const inner = label.trim().replace(/^"([^]*)"$/, '$1')
  return inner
    .replace(/^`([^]*)`$/, '$1')
    .replace(/<br\s*\/?>|\\n/gi, '\n')
    .replace(/[#&](\w{1,8});/g, (code, name: string) => {
      const number = /^\d+$/.test(name) ? Number(name) : undefined
      // A code for a sign that nobody sees stays as it is written.
      if (number !== undefined) {
        return number >= 32 && number < 0xd800 && !(number >= 127 && number < 160) ? String.fromCodePoint(number) : code
      }
      return entities[name] ?? code
    })
    .replace(/[^\P{Cc}\n]/gu, ' ')
    .trim()
}

/** The longest text of a diagram, and the longest line in it, so that none holds the window. */
export const MOST_SOURCE = 100_000

const MOST_LINE = 2_000

/** The text within a block of code, when the whole text is one, and else the text itself. */
export const withoutFence = (text: string) =>
  /^\s*(`{3,}|~{3,})\s*(?:mermaid)?\s*\n([^]*?)\n?\1\s*$/.exec(text)?.[2] ?? text

/** The lines that say something, without comments and settings. Several blanks say no more than one, and some patterns take long over many. */
const linesOf = (text: string): TextLine[] => {
  const lines = text.split('\n').map((line, index) => ({ number: index + 1, text: line.trim().replace(/\s+/g, ' ') }))
  const first = lines.findIndex(({ text }) => text)
  // The settings of Mermaid can stand between two lines of dashes before everything else.
  const end = lines[first]?.text === '---' ? lines.findIndex(({ text }, index) => index > first && text === '---') : -1
  return lines.slice(end + 1).filter(({ text }) => text && !text.startsWith('%%'))
}

/** The lines of a whole diagram. A text that is too long for one throws a `DiagramError`. */
export const sourceLines = (text: string) => {
  if (text.length > MOST_SOURCE) {
    throw new DiagramError(1, 'this text is too long for one diagram.')
  }
  const lines = linesOf(withoutFence(text.replace(/\r\n?/g, '\n')))
  const long = lines.find(({ text }) => text.length > MOST_LINE)
  if (long) {
    throw new DiagramError(long.number, 'this line is too long.')
  }
  return lines
}

const headerOf = (text: string) => linesOf(withoutFence(text.slice(0, 5_000)))[0]?.text ?? ''

/** Whether a text begins as a sequence diagram, which is drawn whole in a card. */
export const isSequence = (text: string) => headerOf(text) === 'sequenceDiagram'

/** How each diagram begins that is made of shapes and of lines between them. */
export const graphs = {
  flowchart: /^(flowchart|graph)(-elk)?(\s|;|$)/,
  classes: /^classDiagram(-v2)?$/,
  entities: /^erDiagram$/,
  states: /^stateDiagram(-v2)?$/
}

/** Whether a text begins as a diagram that can be drawn as shapes. */
export const isGraph = (text: string) => {
  const header = headerOf(text)
  return Object.values(graphs).some((kind) => kind.test(header))
}
