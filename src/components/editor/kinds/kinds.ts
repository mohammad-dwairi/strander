import type { IconName } from '@components/controls'
import type { BlockKind } from '../commands'

/** The level of the largest headings, as for the text that is drawn: under a title, or under the heading of a section. */
export type Level = 2 | 3

export interface Kind {
  readonly id: BlockKind
  readonly name: string
  readonly icon: IconName
  /** What makes the same when it is typed at the start of a line. */
  readonly typed?: string
  /** Other words that a person may look for. */
  readonly also: string
  /** Whether it is only put in, and no block that is there is turned into it. */
  readonly isOnlyNew?: boolean
}

/** A link, which is no block. What it leads to is chosen first. */
export type LinkKind = Omit<Kind, 'id'> & { readonly id: 'link' }

const link: LinkKind = {
  id: 'link',
  name: 'Link',
  icon: 'link',
  also: 'tracker ticket canvas document project file web address live card'
}

const kinds: readonly Kind[] = [
  { id: 'text', name: 'Text', icon: 'text', also: 'paragraph plain body' },
  {
    id: 'heading',
    name: 'Heading',
    icon: 'heading',
    typed: '##',
    also: 'title h1 h2'
  },
  {
    id: 'small-heading',
    name: 'Small heading',
    icon: 'small-heading',
    typed: '###',
    also: 'subtitle h3'
  },
  {
    id: 'bullets',
    name: 'Bulleted list',
    icon: 'bullets',
    typed: '-',
    also: 'bullets unordered points'
  },
  {
    id: 'numbers',
    name: 'Numbered list',
    icon: 'numbers',
    typed: '1.',
    also: 'ordered'
  },
  {
    id: 'tasks',
    name: 'Task list',
    icon: 'task',
    typed: '[]',
    also: 'todo to-do checkbox check'
  },
  {
    id: 'quote',
    name: 'Quote',
    icon: 'quote',
    typed: '>',
    also: 'blockquote citation'
  },
  {
    id: 'code',
    name: 'Code',
    icon: 'code',
    typed: '```',
    also: 'block snippet'
  },
  {
    id: 'note',
    name: 'Note',
    icon: 'info',
    typed: '[!note]',
    also: 'callout box info aside'
  },
  {
    id: 'tip',
    name: 'Tip',
    icon: 'bulb',
    typed: '[!tip]',
    also: 'note callout box hint',
    isOnlyNew: true
  },
  {
    id: 'warning',
    name: 'Warning',
    icon: 'warning',
    typed: '[!warning]',
    also: 'note callout box caution danger',
    isOnlyNew: true
  },
  {
    id: 'folded-note',
    name: 'Folded note',
    icon: 'chevron-right',
    typed: '[!note]-',
    also: 'details toggle collapse more',
    isOnlyNew: true
  },
  {
    id: 'answer',
    name: 'Answer',
    icon: 'answer',
    also: 'question decision verdict spike box callout'
  },
  {
    id: 'walkthrough',
    name: 'Walkthrough',
    icon: 'steps',
    also: 'steps tour explanation guide how code numbered'
  },
  {
    id: 'table',
    name: 'Table',
    icon: 'table',
    also: 'rows columns grid cells spreadsheet',
    isOnlyNew: true
  },
  {
    id: 'comparison',
    name: 'Comparison',
    icon: 'comparison',
    also: 'options pros cons decision table versus',
    isOnlyNew: true
  },
  {
    id: 'chart',
    name: 'Chart',
    icon: 'bars',
    also: 'graph bars line data table',
    isOnlyNew: true
  },
  {
    id: 'key-numbers',
    name: 'Key numbers',
    icon: 'number',
    also: 'metrics kpi chart data before now',
    isOnlyNew: true
  },
  {
    id: 'diagram',
    name: 'Diagram',
    icon: 'uml',
    also: 'flowchart flow mermaid sequence class state architecture boxes arrows picture',
    isOnlyNew: true
  },
  {
    id: 'phases',
    name: 'Phases',
    icon: 'phases',
    also: 'plan timeline roadmap gantt schedule milestones dates',
    isOnlyNew: true
  },
  {
    id: 'line',
    name: 'Divider',
    icon: 'minus',
    typed: '---',
    also: 'line rule separator',
    isOnlyNew: true
  }
]

/** Offered only in a text that can be presented. */
const screenBreak: Kind = {
  id: 'screen-break',
  name: 'Screen break',
  icon: 'screen-break',
  also: 'present presentation slide page new'
}

/** Under the heading of a section, one size of heading is left. */
const inSection = kinds
  .filter(({ id }) => id !== 'heading')
  .map((kind) => (kind.id === 'small-heading' ? { ...kind, name: 'Heading', also: 'title subtitle h3' } : kind))

const kindsFor = (level: Level) => (level === 2 ? kinds : inSection)

/** What a block that is there can be turned into. */
export const turnable = (level: Level) => kindsFor(level).filter(({ isOnlyNew }) => !isOnlyNew)

/** What "/" lists. */
export type Offered = Kind | LinkKind

/** What "/" looks through. */
export interface Offer {
  readonly level: Level
  readonly hasScreens: boolean
  /** Whether its links can lead to what is in Strander. */
  readonly hasLive: boolean
}

/** The kinds whose name, or another word for it, has a word that starts with what is typed. */
export const findKinds = ({ level, hasScreens, hasLive }: Offer, query: string): readonly Offered[] => {
  const wanted = query.trim().toLowerCase()
  const all: readonly Offered[] = [...kindsFor(level), ...(hasScreens ? [screenBreak] : []), ...(hasLive ? [link] : [])]
  return all.filter(({ name, also }) => ` ${name} ${also}`.toLowerCase().includes(` ${wanted}`))
}
