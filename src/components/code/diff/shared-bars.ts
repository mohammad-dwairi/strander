import { EditorView } from '@codemirror/view'

/** Both sides, of which each has its own bar where lines are folded away. */
const BOTH = '.cm-mergeViewEditors'

const BAR = '.cm-collapsedLines'

/**
 * Draws one bar over the two of the sides, with the words in its middle. It goes on the side after. A press goes through it,
 * to the bar of the side below, which also has the words for whoever cannot see.
 */
export const sharedBars = EditorView.updateListener.of(({ view, geometryChanged, viewportChanged }) => {
  if (!geometryChanged && !viewportChanged) {
    return
  }
  view.requestMeasure({
    key: sharedBars,
    read: ({ dom }) => {
      const top = dom.closest(BOTH)?.getBoundingClientRect().top ?? 0
      return [...dom.querySelectorAll(BAR)].map((bar) => {
        const place = bar.getBoundingClientRect()
        return { top: place.top - top, height: place.height, words: bar.textContent }
      })
    },
    write: (bars, { dom }) => {
      const both = dom.closest(BOTH)
      both?.querySelectorAll(':scope > .cm-sharedBar').forEach((bar) => bar.remove())
      both?.append(
        ...bars.map(({ top, height, words }) => {
          const bar = document.createElement('div')
          bar.className = 'cm-sharedBar'
          bar.setAttribute('aria-hidden', 'true')
          bar.textContent = words
          Object.assign(bar.style, { top: `${top}px`, height: `${height}px` })
          return bar
        })
      )
    }
  })
})
