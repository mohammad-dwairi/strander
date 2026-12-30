import { openSearchPanel } from '@codemirror/search'
import { EditorView } from '@codemirror/view'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { createCodeEditor } from '../../editor/code-editor'
import type { CodeEditor } from '../../editor/types'
import { openReplace } from '../find-panel'

let editor: CodeEditor | undefined

afterEach(() => {
  act(() => editor?.dispose())
  document.body.replaceChildren()
})

const TEXT = 'price\nprices\nPrice\ntotal\n'

const open = (canWrite = true) => {
  editor = createCodeEditor({ name: 'a.unknown', text: TEXT, canWrite, onChange: () => {} })
  editor.mount(document.body)
  const view = EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!
  return { view, user: userEvent.setup(), text: () => view.state.doc.toString() }
}

const field = () => screen.getByRole('textbox', { name: 'Find' })
const count = () => screen.getByRole('status').textContent

describe('the bar that finds in a file', () => {
  it('should count what is there, and say at which one the person is', async () => {
    const { view, user } = open()
    act(() => void openSearchPanel(view))
    expect(document.activeElement).toBe(field())

    await user.type(field(), 'price')
    await waitFor(() => expect(count()).toBe('3 matches'))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(count()).toMatch(/^[1-3] of 3$/))
    const first = count()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(count()).not.toBe(first))
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    await waitFor(() => expect(count()).toBe(first))

    await user.click(screen.getByRole('button', { name: 'Match case' }))
    await waitFor(() => expect(count()).toMatch(/2/))
    await user.click(screen.getByRole('button', { name: 'Whole words' }))
    await waitFor(() => expect(count()).toMatch(/1/))
    await user.type(field(), 'x')
    await waitFor(() => expect(count()).toBe('Nothing found'))
  })

  it('should go with Escape, and give the focus back to the code', async () => {
    const { view, user } = open()
    act(() => void openSearchPanel(view))

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('textbox', { name: 'Find' })).toBe(null)
    expect(view.hasFocus).toBe(true)
  })

  it('should replace one, and then all', async () => {
    const { view, user, text } = open()
    act(() => void openReplace(view))
    const other = screen.getByRole('textbox', { name: 'Replace with' })
    expect(document.activeElement).toBe(other)
    await user.type(other, 'cost')
    await user.type(field(), 'price{Enter}')

    await user.click(screen.getByRole('button', { name: 'Replace' }))
    await user.click(screen.getByRole('button', { name: 'Replace all' }))

    expect(text()).toBe('cost\ncosts\ncost\ntotal\n')
  })

  it('should offer to replace nothing where the code cannot be changed', () => {
    const { view } = open(false)
    act(() => void openReplace(view))

    expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBe(null)
    expect(screen.queryByRole('button', { name: 'Replace' })).toBe(null)
  })
})
