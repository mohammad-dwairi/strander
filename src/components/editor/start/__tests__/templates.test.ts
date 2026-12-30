import { history, undo } from 'prosemirror-history'
import { EditorState, TextSelection } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'

import { readSyntax } from '@components/markdown/tree/tree'
import { nodes } from '../../schema/schema'
import { open } from '../../text/read'
import { createWriter } from '../../text/write'
import { startWith, templates } from '../templates'

const read = (text: string) => open(text, readSyntax(text), { keepsLines: false, hasLive: true })

const begun = (name: string) => {
  let state = EditorState.create({ doc: read('').doc, plugins: [history()] })
  const step = (tr: EditorState['tr']) => {
    state = state.apply(tr)
  }
  startWith(templates.find((template) => template.name === name)!)(state, step)
  return { state: () => state, step }
}

const written = (state: EditorState) => createWriter(new Map())(state.doc)

describe('a template', () => {
  it.each([
    ['Plan', '## Goal\n\n## Approach\n\n## Decisions\n\n## Steps\n\n- [ ]\n- [ ]\n\n## Open questions'],
    ['Meeting notes', '## What we talked about\n\n## Decided\n\n## To do\n\n- [ ]\n- [ ]'],
    ['Walkthrough', '1. **First**\n\n2. **Then**\n\n3. **At the end**']
  ])('should be ordinary Markdown: %s', (name, text) => {
    expect(written(begun(name).state())).toContain(text)
  })

  it('should ask for a decision with an open answer and a comparison', () => {
    const { state } = begun('Decision')
    const text = written(state())

    expect(text).toContain('**What has to be decided?**')
    expect(text).toContain('- Needed by:')
    expect(text).toContain('| Effort |')
    const { selection, doc } = state()
    expect(doc.textBetween(selection.from, selection.to)).toBe('What has to be decided?')
  })

  it.each(templates.map(({ name }) => name))('should be the same blocks when it is opened again: %s', (name) => {
    const text = written(begun(name).state())
    const again = read(text).doc

    expect(createWriter(new Map())(again)).toBe(text)
    expect(again.content.content.some(({ type }) => type === nodes.source)).toBe(false)
  })

  it.each(templates.map(({ name }) => name))('should be gone with one undo: %s', (name) => {
    const { state, step } = begun(name)
    undo(state(), step)

    expect(written(state())).toBe('')
  })

  it('should have the cursor in the empty line where the person writes first', () => {
    const { state } = begun('Plan')
    const { selection } = state()

    expect(selection).toBeInstanceOf(TextSelection)
    expect(selection.$from.parent.type).toBe(nodes.paragraph)
    expect(selection.$from.index(0)).toBe(1)
  })
})
