import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { use, useEffect } from 'react'

import { FileLinksContext, type Live } from '@components/links'
import { linkedFiles, linkedRecords, setLinks } from '../links'

/** Asks for what the text leads to, and shows in it what is there. */
export const useLinked = (view: EditorView | undefined, state: EditorState, live?: Live) => {
  const files = use(FileLinksContext)
  const ask = files?.ask
  useEffect(() => ask?.(linkedFiles(state.doc)), [ask, state.doc])
  const askNames = live?.ask
  useEffect(() => askNames?.(linkedRecords(state.doc)), [askNames, state.doc])
  useEffect(() => {
    if (view) {
      setLinks(view, files, live)
    }
  }, [view, files, live])
}
