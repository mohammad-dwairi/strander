import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { use, useEffect, useRef } from 'react'

import { FileLinksContext, type PointedLink } from '@components/links'
import { linkAt } from '../commands'
import { pointedAt } from '../links'
import { hasFocus } from '../plugins'

/** The link to a file that the cursor is in, as it is drawn. */
const linkOfCursor = (view: EditorView): PointedLink | undefined => {
  const link = linkAt(view.state)
  const { node } = link ? view.domAtPos(link.from, 1) : {}
  const element = node instanceof Element ? node : node?.parentElement
  return element ? pointedAt(element) : undefined
}

const isSame = (one?: PointedLink, other?: PointedLink) =>
  one?.words === other?.words &&
  one?.file === other?.file &&
  JSON.stringify(one?.lines) === JSON.stringify(other?.lines)

/** Shows the lines of the link that the cursor is in, where the code stands beside the text. They stay while the person is in the code. */
export const usePointing = (view: EditorView | undefined, state: EditorState) => {
  const hold = use(FileLinksContext)?.lead?.hold
  const held = useRef<PointedLink>(undefined)
  useEffect(() => {
    if (!view || !hold || !hasFocus(state)) {
      return
    }
    const link = linkOfCursor(view)
    if (!isSame(link, held.current)) {
      held.current = link
      hold(link)
    }
  }, [hold, state, view])
}
