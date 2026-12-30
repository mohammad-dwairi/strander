import { Plugin, TextSelection } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

import styles from '../editor.module.css'
import { chooseLink } from '../links'
import { nodes } from '../schema'

const SVG = 'http://www.w3.org/2000/svg'

/** The same sign as that of code in the menus, which no part of React draws here. */
const sign = () => {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(SVG, 'path')
  path.setAttribute('d', 'M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5')
  svg.append(path)
  return svg
}

/** Asks which lines of a file a step is about. */
const button = (view: EditorView, getPos: () => number | undefined) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.tabIndex = -1
  button.contentEditable = 'false'
  button.className = styles.choose
  button.append(sign(), 'Lines of a file')
  button.addEventListener('mousedown', (event) => event.preventDefault())
  button.addEventListener('click', () => {
    const at = getPos()
    if (at !== undefined) {
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)))
      void chooseLink(view)
    }
  })
  return button
}

/** A step that has a line without words, and nothing else yet, offers to show the code that it is about. */
export const linesOfStep = new Plugin({
  props: {
    decorations: ({ doc, selection }) => {
      const offers: Decoration[] = []
      doc.forEach((walkthrough, start) => {
        if (walkthrough.type !== nodes.walkthrough) {
          return
        }
        walkthrough.forEach((step, offset) => {
          const line = step.maybeChild(1)
          const at = start + 1 + offset + 1 + step.firstChild!.nodeSize
          const isWaiting = step.childCount === 2 && line!.type === nodes.paragraph && line!.content.size === 0
          // Who writes there needs the line.
          if (isWaiting && selection.from !== at + 1) {
            offers.push(
              Decoration.node(at, at + 2, { class: styles.waits }),
              Decoration.widget(at + 1, button, {
                key: 'lines',
                side: -1,
                ignoreSelection: true,
                stopEvent: () => true
              })
            )
          }
        })
      })
      return offers.length > 0 ? DecorationSet.create(doc, offers) : null
    }
  }
})
