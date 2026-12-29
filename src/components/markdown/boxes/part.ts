import type { PhrasingContent, RootContent } from 'mdast'

import type { IconName } from '@components/controls'
import type { WebForm } from '@components/links'
import type { TableLook } from '../table'

/**
 * The parts of a text that stand out: a note, the answer to a question, and a walkthrough. Any other program shows a quote or
 * a numbered list, with a sign in its first line or a comment above it that says what it is, so a text loses nothing there.
 */
export type NoteKind = 'note' | 'tip' | 'important' | 'warning' | 'caution'

/** The kinds that GitHub knows, with what each is called when a note has no title of its own. */
export const noteKinds: Readonly<Record<NoteKind, { readonly name: string; readonly icon: IconName }>> = {
  note: { name: 'Note', icon: 'info' },
  tip: { name: 'Tip', icon: 'bulb' },
  important: { name: 'Important', icon: 'info' },
  warning: { name: 'Warning', icon: 'warning' },
  caution: { name: 'Caution', icon: 'warning' }
}

/** Whether a note opens and closes, and how it is at first: closed with "-" and open with "+", as Obsidian has it. */
export type Fold = '' | '-' | '+'

export interface Note {
  readonly kind: NoteKind
  readonly fold: Fold
  readonly title: readonly PhrasingContent[]
  readonly body: readonly RootContent[]
}

export interface Answer {
  readonly question: readonly PhrasingContent[]
  readonly body: readonly RootContent[]
}

/** One step of a walkthrough. What it says can show code and all else that a line of its own can. */
export interface Step {
  readonly title: readonly PhrasingContent[]
  readonly body: readonly RootContent[]
}

/** A block at the top of a text, with the comment above it when that belongs to it. */
export interface Part {
  readonly node: RootContent
  readonly comment?: RootContent
  readonly note?: Note
  readonly answer?: Answer
  readonly steps?: readonly Step[]
  /** What a table is shown as. */
  readonly look?: TableLook
  /** What a link of the web is shown as. */
  readonly as?: WebForm
}
