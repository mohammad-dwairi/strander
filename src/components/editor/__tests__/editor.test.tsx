import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { type FC, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { FailureLogContext } from '@components/failures'
import { hostileSamples } from '@components/markdown/__tests__/hostile'
import { Editor, type EditorProps } from '../editor'

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null

const user = userEvent.setup()

const show = (text: string, props: Partial<EditorProps> = {}) => {
  const change = vi.fn<(text: string) => void>()
  let set: (text: string) => void
  const Page: FC = () => {
    const [now, setNow] = useState(text)
    set = setNow
    return (
      <Editor
        label="Text"
        text={now}
        onChange={(text) => {
          change(text)
          setNow(text)
        }}
        level={2}
        placeholder="Write."
        maxLength={1000}
        {...props}
      />
    )
  }
  /** What the log gets. */
  const log = vi.fn<(line: string) => void>()
  render(
    <FailureLogContext value={log}>
      <Page />
    </FailureLogContext>
  )
  return { change, log, set: (text: string) => set(text) }
}

const text = () => screen.getByRole('textbox', { name: 'Text' })

describe('the editor', () => {
  it('should show a text as it is read, and change nothing by it', async () => {
    const { change } = show('## Goal\n\n- [x] a\n- **b**\n\n| c |\n| - |\n\n[d](https://web.invalid/d)')

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Goal')
    expect(screen.getByRole('checkbox').ariaChecked).toBe('true')
    expect(await screen.findByRole('table')).toBeTruthy()
    expect(text().textContent).toContain('(https://web.invalid/d)')
    expect(change).not.toHaveBeenCalled()
    const rules = {
      // Nothing is laid out here, and the text stands alone.
      'color-contrast': { enabled: false },
      region: { enabled: false }
    }
    const { violations } = await axe.run(document.body, { rules })
    expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
  })

  it('should tick a task that is pressed', () => {
    const { change } = show('- [ ] a\n- [ ] b')

    fireEvent.mouseDown(screen.getAllByRole('checkbox')[1])

    expect(change).toHaveBeenLastCalledWith('- [ ] a\n- [x] b')
  })

  it('should take a text from elsewhere, and keep its own', async () => {
    const { set } = show('a')
    const before = text()
    await user.click(before)
    await user.paste('b ')
    expect(text()).toBe(before)
    expect(before.textContent).toBe('b a')

    set('c')

    await waitFor(() => expect(text().textContent).toBe('c'))
  })

  it('should change only what differs from a text from elsewhere, and undo its own words alone', async () => {
    const { change, set } = show('# One\n\ntwo\n\n* three\n* four')
    const before = text()
    const list = screen.getByRole('list')
    await user.click(before)
    await user.paste('b ')

    set('# b One\n\ntwo and more\n\n* three\n* four')

    await waitFor(() => expect(before.textContent).toBe('b Onetwo and morethreefour'))
    expect(text()).toBe(before)
    expect(screen.getByRole('list')).toBe(list)
    fireEvent.keyDown(before, { key: 'z', ctrlKey: true })
    // The list keeps its own signs, which the editor would write in another way.
    expect(change).toHaveBeenLastCalledWith('# One\n\ntwo and more\n\n* three\n* four')
  })

  it('should take a text that was there before, and one with other addresses', async () => {
    const { set } = show('a')
    await user.click(text())
    await user.paste('b ')
    set('a')
    await waitFor(() => expect(text().textContent).toBe('a'))
    set('c [d][e]\n\n[e]: https://web.invalid')
    await waitFor(() => expect(text().textContent).toContain('c '))
    set('')
    await waitFor(() => expect(text().textContent).toBe(''))
  })

  it('should take no more than it has room for, and say so', async () => {
    const { change } = show('a', { maxLength: 5 })
    await user.click(text())
    await user.paste('123456')

    expect(change).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toContain('5 characters at most')
    await user.paste('b ')
    expect(change).toHaveBeenLastCalledWith('b a')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('should go on when all is selected and deleted while the pointer is on the last block', () => {
    const { change } = show('one\n\ntwo')
    // Nothing is laid out here, so the pointer is said to be on the second block.
    const inSecond = vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue({ pos: 6, inside: 5, affinity: 1 })
    const place = { left: 0, right: 0, top: 0, bottom: 0 }
    const ofLine = vi.spyOn(EditorView.prototype, 'coordsAtPos').mockReturnValue(place)
    const handle = () => screen.queryByRole('button', { name: 'Move or change this block' })
    fireEvent.pointerMove(text())
    expect(handle()).toBeTruthy()

    fireEvent.keyDown(text(), { key: 'a', ctrlKey: true })
    fireEvent.keyDown(text(), { key: 'Backspace' })

    expect(change).toHaveBeenLastCalledWith('')
    expect(text().textContent).toBe('')
    expect(handle()).toBeNull()
    inSecond.mockRestore()
    ofLine.mockRestore()
  })

  it('should have its handle again when a text from elsewhere took the block of the open menu away', async () => {
    const { set } = show('one\n\ntwo')
    const inFirst = vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue({ pos: 1, inside: 0, affinity: 1 })
    const place = { left: 0, right: 0, top: 0, bottom: 0 }
    const ofLine = vi.spyOn(EditorView.prototype, 'coordsAtPos').mockReturnValue(place)
    const handle = () => screen.queryByRole('button', { name: 'Move or change this block', hidden: true })
    fireEvent.pointerMove(text())
    fireEvent.click(handle()!)
    expect(screen.getByRole('menu', { name: 'Block' })).toBeTruthy()

    set('three\n\ntwo')
    await waitFor(() => expect(handle()).toBeNull())
    fireEvent.pointerMove(text())

    expect(handle()).toBeTruthy()
    expect(screen.queryByRole('menu')).toBeNull()
    inFirst.mockRestore()
    ofLine.mockRestore()
  })

  it('should give up a drag when a text from elsewhere comes, whose blocks are at other places', async () => {
    const { set, change } = show('one\n\ntwo\n\nthree')
    HTMLElement.prototype.setPointerCapture = () => {}
    const inFirst = vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue({ pos: 1, inside: 0, affinity: 1 })
    const place = { left: 0, right: 0, top: 0, bottom: 0 }
    const ofLine = vi.spyOn(EditorView.prototype, 'coordsAtPos').mockReturnValue(place)
    const page = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    fireEvent.pointerMove(text())
    const handle = screen.getByRole('button', { name: 'Move or change this block' })
    // Each block stands 20 below the one before.
    const boxes = vi.spyOn(HTMLParagraphElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      return new DOMRect(0, [...this.parentElement!.children].indexOf(this) * 20, 0, 20)
    })
    // The next frame is not there yet.
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1)
    fireEvent.pointerDown(handle, { button: 0, clientY: 0 })
    fireEvent.pointerMove(handle, { buttons: 1, clientY: 60 })
    expect(handle.dataset.dragged).toBe('true')

    set('one\n\ntwo and more\n\nthree')
    await waitFor(() => expect(text().textContent).toContain('and more'))
    fireEvent.pointerUp(handle, { clientY: 60 })

    expect(change).not.toHaveBeenCalled()
    expect(text().textContent).toBe('onetwo and morethree')
    inFirst.mockRestore()
    ofLine.mockRestore()
    page.mockRestore()
    boxes.mockRestore()
    frame.mockRestore()
  })

  it('should make another kind of the block whose words are selected', async () => {
    const place = { left: 0, right: 0, top: 0, bottom: 0 }
    const ofLine = vi.spyOn(EditorView.prototype, 'coordsAtPos').mockReturnValue(place)
    const { change } = show('one')
    act(() => text().focus())
    document.getSelection()!.selectAllChildren(screen.getByText('one'))
    act(() => void document.dispatchEvent(new Event('selectionchange')))

    await user.click(await screen.findByRole('button', { name: 'Turn into, now Text' }))
    await user.click(screen.getByRole('menuitem', { name: 'Heading' }))

    expect(change).toHaveBeenLastCalledWith('## one')
    ofLine.mockRestore()
  })

  it('should delete the table that the cursor is in', async () => {
    const { change } = show('')
    act(() => text().focus())
    await user.paste('a\tb\nc\td')

    await user.click(screen.getByRole('button', { name: 'Table options' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete table' }))

    expect(change).toHaveBeenLastCalledWith('')
  })

  it('should begin anew with what was written when it fails, and log none of it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { log, change } = show('')
    act(() => text().focus())
    // The menu of a table asks for its element once it is there.
    vi.spyOn(EditorView.prototype, 'nodeDOM').mockImplementationOnce(() => {
      throw new RangeError('What a person wrote')
    })

    await user.paste('a\tb\nc\td')

    expect(log.mock.calls).toEqual([['An editor could not be drawn: RangeError']])
    expect(screen.getAllByRole('cell').map(({ textContent }) => textContent)).toContain('d')
    act(() => text().focus())
    await user.paste('x')
    expect(change.mock.lastCall![0]).toContain('x')
    expect(change.mock.lastCall![0]).toContain('| c')
  })

  it('should show its text to read when it fails again and again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = vi.spyOn(EditorState, 'create').mockImplementation(() => {
      throw new RangeError('What a person wrote')
    })
    const { log } = show('one')
    failing.mockRestore()

    expect(screen.getByText('one')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Edit as plain text' })).toBeTruthy()
    expect(log).toHaveBeenCalledTimes(2)
  })

  it('should offer a text that would hold the window to read, or to write as it is', async () => {
    const { change } = show(`${'> '.repeat(500)}a`, { maxLength: 5000 })
    await user.click(screen.getByRole('button', { name: 'Edit as plain text' }))

    await user.type(text(), 'b')

    expect(change.mock.lastCall![0]).toMatch(/^> .*ab$/)
  })

  it.each(hostileSamples)('should not act on $name', async ({ text: hostile }) => {
    const { change } = show(hostile, { maxLength: 100_000 })
    await screen.findByRole('textbox', { name: 'Text' })

    const acting =
      'a, img, script, iframe, form, svg, meta, style, input, object, embed, [onclick], [onerror], [onload]'
    expect(
      [...document.body.querySelectorAll(acting)]
        // Two signs of the editor's own, without an address.
        .filter(({ className }) => className !== 'ProseMirror-separator')
        // The drawing of a diagram, and not what is in it.
        .filter((one) => !one.matches('[data-diagram] > svg'))
        // The sign of an answer that is still open.
        .filter((one) => !one.matches('[data-answer] > span > svg'))
        // The menu of a table, which has nothing of the text.
        .filter((one) => !one.closest('[data-text-menu]'))
        .map(({ outerHTML }) => outerHTML)
    ).toEqual([])
    expect(change).not.toHaveBeenCalled()
  })
})

describe('the editor as a field', () => {
  it('should have its tools in sight, and none of the blocks that only Strander reads', async () => {
    const { change } = show('one', { isField: true })
    const tools = screen.getByRole('toolbar', { name: 'Tools of Text' })
    expect(tools.textContent).toMatch(/^Text/)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Link' }).disabled).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Task list' }))

    expect(change).toHaveBeenLastCalledWith('- [ ] one')
    expect(screen.getByRole('button', { name: 'Task list' }).ariaPressed).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Task list' }))
    expect(change).toHaveBeenLastCalledWith('one')
    expect(screen.queryByRole('button', { name: 'Strikethrough' })).toBeNull()
  })
})
