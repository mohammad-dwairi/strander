import type { FC } from 'react'

import type { TextComments } from './comments'
import { EditorError } from './editor-error'
import type { Level } from './kinds'
import { Opened } from './opened'
import { Plain } from './plain'
import type { Marked } from './plugins'

export interface EditorProps {
  /** Names the text to assistive technology. */
  readonly label: string
  /** Markdown, as it is kept. */
  readonly text: string
  readonly onChange: (text: string) => void
  /** The level of its largest headings, as in `Markdown`. */
  readonly level: Level
  /** What an empty text asks for. */
  readonly placeholder: string
  readonly maxLength: number
  /** Whether each line stays one, for a text that was never written as Markdown. */
  readonly keepsLines?: boolean
  /** Whether it can be presented, so that a person may say where a new screen starts. */
  readonly hasScreens?: boolean
  /** Whether it offers what a document can start with, while nothing is written in it. */
  readonly hasTemplates?: boolean
  /** Whether it is all of the page, so that a press anywhere below it goes on writing. */
  readonly isPage?: boolean
  /** Whether it is in a small box that can be zoomed: there it has no handles beside its blocks, only their keys. */
  readonly isInCard?: boolean
  /**
   * Whether it is a field of a form, for a text that is read elsewhere: its label and its tools stand above it, and it offers
   * only the blocks that everybody's Markdown has.
   */
  readonly isField?: boolean
  /** Where on the screen the cursor starts, and at the end of a text that says none. */
  readonly startsAt?: { readonly x: number; readonly y: number } | 'end'
  /** Whether it takes the focus once it is there, unless the person writes in another field by then. */
  readonly autoFocus?: boolean
  /** The sentences that are marked, and whose they are. */
  readonly marked?: Marked
  /** What is said about words of it. Without them nobody can comment on it. */
  readonly comments?: TextComments
}

/**
 * A text that looks finished while it is written. It is Markdown before and after: what nobody changes stays sign for
 * sign, and the text says what is a heading or a list and never how one looks. A text that changes elsewhere, such as on the
 * other side of the page, changes here too, around the cursor. Nothing in it acts but a link to a file of
 * the code, as in `Markdown`.
 */
export const Editor: FC<EditorProps> = (props) => (
  <EditorError plain={<Plain {...props} />}>
    {/* Who wrote in the one that failed goes on in the next. */}
    {(isAnew) => <Opened {...props} {...(isAnew && { autoFocus: true, startsAt: 'end' })} />}
  </EditorError>
)
