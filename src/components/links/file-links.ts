import { createContext } from 'react'

const START = 'strander://code/'

/**
 * What a link to a file of the code leads to: the name of the folder of a codebase, and the way in it, such as
 * `shop/src/Price.java`. Nothing for every other address, and for a name with signs that nobody sees. What follows "?" and
 * "#" says which lines of it: see `linesAt`.
 */
export const fileOf = (href = ''): string | undefined => {
  if (!href.startsWith(START)) {
    return undefined
  }
  try {
    const [way] = href.split(/[?#]/)
    const steps = way
      .slice(START.length)
      .split('/')
      .map((step) => decodeURIComponent(step))
    const isWay = steps.every((step) => !['', '.', '..'].includes(step) && !/[/\p{C}]/u.test(step))
    return isWay && steps.length > 1 ? steps.join('/') : undefined
  } catch {
    return undefined
  }
}

const LINES = /#L([1-9]\d{0,6})(?:-L?([1-9]\d{0,6}))?$/

const AT = /([?&])at=([\da-f]{40}|[\da-f]{64})(?=[&#]|$)/

/** The lines that a link to a file is about, such as `#L18-L23`, and the commit that they were counted in, `?at=…`. */
export interface LinesAt {
  readonly from: number
  readonly to: number
  readonly commit?: string
}

export const linesAt = (href = ''): LinesAt | undefined => {
  const [, first, last = first] = LINES.exec(href) ?? []
  if (!first || Number(last) < Number(first)) {
    return undefined
  }
  return { from: Number(first), to: Number(last), commit: AT.exec(href)?.[2] }
}

/** The address with other lines, and with all else that it says. */
export const withLines = (href: string, { from, to, commit }: LinesAt) => {
  const [way] = href.split('#')
  const [file, ...asked] = way.split(/[?&]/).filter((part) => part)
  const says = [...asked.filter((part) => !part.startsWith('at=')), ...(commit ? [`at=${commit}`] : [])]
  const lines = from === to ? `L${from}` : `L${from}-L${to}`
  return `${file}${says.length > 0 ? `?${says.join('&')}` : ''}#${lines}`
}

/** The address of a link to a file. It is an ordinary link of Markdown, so another program shows it as one. */
export const fileAddress = (file: string) => START + file.split('/').map(encodeURIComponent).join('/')

export const nameOfFile = (file: string) => file.slice(file.lastIndexOf('/') + 1)

/** `unlinked` when no codebase of that name is linked to the project. */
export type FileState = 'there' | 'gone' | 'unlinked'

/** What stands after the words of a link to a file: the way to it when they do not say it, and that it is gone. */
export const noteOf = (file: string, words: string, state?: FileState) => {
  const slash = file.indexOf('/')
  const says = [file, file.slice(slash + 1), nameOfFile(file)].includes(words)
  const notes = [
    ...(says ? [] : [file]),
    ...(state === 'gone' ? ['the file is gone'] : []),
    ...(state === 'unlinked' ? [`${file.slice(0, slash)} is not linked to this project`] : [])
  ]
  return notes.length > 0 ? ` (${notes.join(', ')})` : ''
}

/** A link to a file in a text, with the element of its words. */
export interface PointedLink {
  readonly file: string
  readonly lines?: LinesAt
  readonly words: Element
}

/** What links do in a text that stands beside the code: they show there what they are about. */
export interface Lead {
  /** The one whose lines are lit up. */
  readonly pointed?: PointedLink
  /** Tells which one the pointer or the focus is on, and that it is on none any more. */
  readonly point: (link?: PointedLink) => void
  /** Takes the one that was pressed, which stays until something else is, or none any more. */
  readonly hold: (link?: PointedLink) => void
}

/** What the person chose for some words. */
export interface Aimed {
  /** The address of the lines. */
  readonly href: string
  /** The other links of the text, where these say something else from now on. */
  readonly pinned?: (href: string) => string
}

/** What the links to files in a text can do where it is shown. */
export interface FileLinks {
  /** What is known of the files that were asked about. */
  readonly states: ReadonlyMap<string, FileState>
  /** The id of the folder of the Mac that each of them was found in: two can have one name. */
  readonly foundIn: ReadonlyMap<string, string>
  /** Has these looked for from now on. */
  readonly ask: (files: readonly string[]) => void
  /** Shows a file in Strander, at the lines that are named. */
  readonly open: (file: string, lines?: LinesAt) => void
  /** Where the code stands beside the text, so that a press opens nothing. */
  readonly lead?: Lead
  /** Lets the person choose the lines that some words are about, where the code stands beside a text that they write. */
  readonly aim?: (words: string) => Promise<Aimed | undefined>
}

/** Without it, as in a text that somebody else wrote, a link to a file leads nowhere. */
export const FileLinksContext = createContext<FileLinks | undefined>(undefined)
