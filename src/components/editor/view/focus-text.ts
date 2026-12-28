import type { EditorView } from 'prosemirror-view'

/** Goes on in the text after a menu, which gives the focus back to its button as it closes. That can be gone by then. */
export const focusText = (view: EditorView) => {
  view.focus()
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (view.isDestroyed) {
        return
      }
      const { activeElement } = document
      const isNowhere = activeElement === document.body
      if (isNowhere || activeElement?.closest('[data-text-menu]')) {
        view.focus()
      }
    })
  )
}
