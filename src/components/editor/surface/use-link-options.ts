import { type EditorState, NodeSelection, TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { type KeyboardEvent, type MouseEvent, useState } from 'react'

import { isOwn, webAddress } from '@components/links'
import { linkAt } from '../commands'
import { cellAt } from '../table'

/** The menu of the link that the cursor is in: where it was asked for, and what asks for it. */
export const useLinkOptions = (view: EditorView | undefined, state: EditorState, hasLive: boolean) => {
  const [at, setAt] = useState<{ x: number; y: number }>()
  const link = at && linkAt(state)
  const onClick = ({ target }: MouseEvent) => {
    const button = (target as Element).closest('[data-link-options]')
    if (!view || !button || !view.dom.contains(button)) {
      return
    }
    const { left, bottom } = button.getBoundingClientRect()
    const { doc, tr } = view.state
    const place = view.posAtDOM(button, 0)
    view.dispatch(tr.setSelection(TextSelection.near(doc.resolve(place), -1)))
    view.focus()
    setAt({ x: left, y: bottom })
  }
  /** ⇧F10 opens the menu of the link that the cursor is in, or of the part that is selected. */
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const isAsked = (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu'
    if (!view || !isAsked) {
      return
    }
    const { selection } = view.state
    const href = linkAt(view.state)?.href
    const isInLink = hasLive && (isOwn(href) || !!webAddress(href))
    if (cellAt(selection.$from) && !isInLink) {
      event.preventDefault()
      event.currentTarget.querySelector<HTMLElement>('[data-text-menu] button')?.click()
      return
    }
    if (!hasLive) {
      return
    }
    if (selection instanceof NodeSelection) {
      const button = (view.nodeDOM(selection.from) as Element).querySelector('[data-part-options]')
      if (!(button instanceof HTMLElement)) {
        return
      }
      event.preventDefault()
      button.click()
    } else if (isInLink) {
      event.preventDefault()
      const { left, bottom } = view.coordsAtPos(selection.from)
      setAt({ x: left, y: bottom })
    }
  }
  return { asked: at && link && { at, link }, close: () => setAt(undefined), onClick, onKeyDown }
}
