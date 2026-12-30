import { EditorView } from '@codemirror/view'

/** Both sides, of which each has its own bar where lines are folded away. */
const BOTH = '.cm-mergeViewEditors'

const BAR = '.cm-collapsedLines'

/**
 * Draws one bar over the two of the sides, with the words in its middle. It goes on the side after, whose bar hears
 * of a press, and also has the words for whoever cannot see.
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
        return { bar, top: place.top - top, height: place.height }
      })
    },
    write: (bars, { dom }) => {
      const both = dom.closest(BOTH)
      both?.querySelectorAll(':scope > .cm-sharedBar').forEach((bar) => bar.remove())
      both?.append(
        ...bars.map(({ bar, top, height }) => {
          const shared = document.createElement('div')
          shared.className = 'cm-sharedBar'
          shared.setAttribute('aria-hidden', 'true')
          shared.textContent = bar.textContent
          shared.addEventListener('click', () => (bar as HTMLElement).click())
          Object.assign(shared.style, { top: `${top}px`, height: `${height}px` })
          return shared
        })
      )
    }
  })
})
