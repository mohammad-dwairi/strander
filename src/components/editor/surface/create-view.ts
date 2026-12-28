import type { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

import { markdownStyles as markdown } from '@components/markdown'
import styles from '../editor.module.css'
import { changeTo, isFromElsewhere, originsIn } from '../elsewhere'
import type { Level } from '../kinds'
import { slashKey } from '../plugins'
import { createWriter, type Opened } from '../text'
import { nodeViewsFor } from './node-views'
import type { Draw } from './use-drawings'

/** What the view asks of the page while somebody writes, as it is by then. */
export interface Asked {
  readonly onChange: (text: string) => void
  readonly maxLength: number
  /** Whether another text is about to come, over which nothing is written meanwhile. */
  readonly isAwaiting: boolean
}

export interface ViewOptions {
  readonly first: EditorState
  readonly opened: Opened
  readonly label: string
  readonly level: Level
  readonly draw: Draw
  readonly asked: () => Asked
  readonly onState: (state: EditorState) => void
  /** Whether what was typed last was refused, because the text would be too long. */
  readonly onFull: (isFull: boolean) => void
}

/** What the text is to assistive technology, with the kind of block that is chosen in the menu of "/". */
const attributesOf = (state: EditorState, label: string) => {
  const slash = slashKey.getState(state)
  return {
    class: `selectable ${markdown.text} ${styles.text}`,
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': label,
    ...(slash && {
      'aria-controls': styles.kinds,
      'aria-activedescendant': `${styles.kinds}-${slash.chosen}`
    })
  }
}

/**
 * Makes the editor in its place on the page. `take` puts what was read of another text into it, which is not told as a
 * change.
 */
export const createView = (
  host: HTMLElement,
  { first, opened, label, level, draw, asked, onState, onFull }: ViewOptions
) => {
  let write = createWriter(opened.origins)
  let now = write(first.doc)
  const view = new EditorView(host, {
    state: first,
    nodeViews: nodeViewsFor(level, opened.definitions, draw),
    attributes: (state) => attributesOf(state, label),
    dispatchTransaction: (tr) => {
      if (tr.docChanged && asked().isAwaiting) {
        return
      }
      const next = view.state.apply(tr)
      if (isFromElsewhere(tr)) {
        view.updateState(next)
        onFull(false)
      } else if (tr.docChanged) {
        const text = write(next.doc)
        const { onChange, maxLength } = asked()
        const isOver = text.length > maxLength && text.length > now.length
        onFull(isOver)
        if (isOver) {
          return
        }
        view.updateState(next)
        if (text !== now) {
          onChange(text)
        }
        now = text
      } else {
        view.updateState(next)
      }
      onState(view.state)
    }
  })
  const take = (next: Opened) => {
    view.dispatch(changeTo(view.state, next.doc))
    write = createWriter(originsIn(view.state.doc, next))
    now = write(view.state.doc)
  }
  return { view, take }
}
