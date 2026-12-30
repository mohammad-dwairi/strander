import { getSearchQuery, openSearchPanel, setSearchQuery } from '@codemirror/search'
import { StateEffect } from '@codemirror/state'
import type { Command, EditorView, Panel } from '@codemirror/view'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

import { countMatches } from './count-matches'
import { FindBar } from './find-bar'

/** Shows the row to replace, or takes it away. */
const showReplace = StateEffect.define<boolean>()

const fieldIn = (view: EditorView, name: 'search' | 'replace') =>
  view.dom.querySelector<HTMLInputElement>(`.cm-find [name=${name}]`)

/** The bar over the code in which the person looks for words. CodeMirror opens it, and React draws it. */
export const findPanel = (view: EditorView): Panel => {
  const dom = document.createElement('div')
  dom.className = 'cm-find'
  const root = createRoot(dom)
  let isReplacing = false
  const draw = () => {
    const query = getSearchQuery(view.state)
    root.render(
      <FindBar
        view={view}
        query={query}
        matches={countMatches(query, view.state)}
        isReplacing={view.state.readOnly ? undefined : isReplacing}
        onReplacing={(isReplacing) => {
          view.dispatch({ effects: showReplace.of(isReplacing) })
          fieldIn(view, isReplacing ? 'replace' : 'search')?.focus()
        }}
      />
    )
  }
  // At once, because CodeMirror and `openReplace` give a field the focus right after.
  flushSync(draw)
  return {
    dom,
    top: true,
    mount: () => {
      const field = fieldIn(view, 'search')
      field?.focus()
      field?.select()
    },
    update: ({ transactions, docChanged, selectionSet, startState, state }) => {
      const effects = transactions.flatMap(({ effects }) => effects)
      const shown = effects.find((effect) => effect.is(showReplace))
      if (shown) {
        isReplacing = shown.value
        flushSync(draw)
      } else if (
        docChanged ||
        selectionSet ||
        startState.readOnly !== state.readOnly ||
        effects.some((effect) => effect.is(setSearchQuery))
      ) {
        draw()
      }
    },
    // Not while React may still draw something else.
    destroy: () => queueMicrotask(() => root.unmount())
  }
}

/** Opens the bar with the row to replace, and goes to its field. */
export const openReplace: Command = (view) => {
  openSearchPanel(view)
  view.dispatch({ effects: showReplace.of(true) })
  fieldIn(view, 'replace')?.focus()
  return true
}
