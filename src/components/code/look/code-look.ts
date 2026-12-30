import { syntaxHighlighting } from '@codemirror/language'
import { highlightSelectionMatches, search } from '@codemirror/search'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { drawSelection, EditorView, highlightSpecialChars, lineNumbers } from '@codemirror/view'

import { findPanel } from '../find'
import { languageOf } from '../languages'
import { colours } from './colours'
import { nameColours } from './name-colours'
import { look, SELECTING } from './theme'

/** The nonce that the page's content policy gives to the styles that are added while the app runs. */
const nonce = () => document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce ?? ''

/** What everything that shows code has: its look, its language, and the signs that nobody sees drawn. */
export const shownCode = (name: string) => {
  const language = new Compartment()
  const extensions: Extension = [
    EditorView.cspNonce.of(nonce()),
    lineNumbers(),
    highlightSpecialChars(),
    drawSelection(),
    EditorView.editorAttributes.compute(['selection'], ({ selection }): Record<string, string> =>
      selection.ranges.every(({ empty }) => empty) ? {} : { class: SELECTING }
    ),
    EditorState.tabSize.of(4),
    highlightSelectionMatches(),
    search({ top: true, createPanel: findPanel }),
    syntaxHighlighting(colours),
    nameColours,
    look,
    language.of([])
  ]
  return {
    extensions,
    /** Gives an editor its language once that is read. Without it, the code is there without colours. */
    colour: async (view: EditorView, isDisposed: () => boolean) => {
      try {
        const support = await languageOf(name)?.load()
        if (support && !isDisposed()) {
          view.dispatch({ effects: language.reconfigure(support) })
        }
      } catch (error) {
        console.error(error)
      }
    }
  }
}
