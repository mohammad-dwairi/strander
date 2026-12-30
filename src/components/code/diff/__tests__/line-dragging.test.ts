import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { expect, it } from 'vitest'

import { putWritten, reachOf } from '../line-dragging'
import { lineWriting } from '../line-writing'

it.each([
  ['down', 5, 7, { from: 5, to: 7 }],
  ['up', 7, 5, { from: 5, to: 7 }],
  ['nowhere', 5, 5, { from: 5, to: 5 }],
  ['past the last one that can be taken', 6, 20, { from: 6, to: 9 }],
  ['before the first one', 6, 1, { from: 4, to: 6 }],
  ['to a place that can be taken again, behind one that cannot', 8, 13, { from: 8, to: 9 }]
])('should take the lines of a drag %s', (_, start, pointed, lines) => {
  expect(reachOf(start, pointed, (line) => (line >= 4 && line <= 9) || line >= 12)).toEqual(lines)
})

it('should mark the lines that somebody writes about with their numbers, and end them with the sign', () => {
  const writing = { takes: () => true, onLines: () => {} }
  const view = new EditorView({
    state: EditorState.create({ doc: 'a\nb\nc\nd', extensions: lineWriting('after', () => writing) }),
    parent: document.body
  })

  view.dispatch({ effects: putWritten.of([{ from: 2, to: 3 }]) })

  const marked = (selector: string) => [...view.dom.querySelectorAll(selector)].map((one) => one.textContent)
  expect(marked('.cm-line.cm-written')).toEqual(['b', 'c'])
  expect(marked('.cm-lineNumbers .cm-written')).toEqual(['2', '3'])
  expect(marked('.cm-notes .cm-written')).toEqual(['', '+'])
  view.destroy()
})
