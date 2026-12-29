import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type FC, useState } from 'react'
import { expect, it, vi } from 'vitest'

import { type Live, LiveContext } from '@components/links'
import { Editor } from '../../editor'

document.elementFromPoint = () => null

const user = userEvent.setup()

const show = (start = '') => {
  const change = vi.fn<(text: string) => void>()
  const choose = vi.fn<Live['choose']>(() =>
    Promise.resolve({ href: 'strander://code/shop/src/price.ts#L1-L6', words: 'price.ts' })
  )
  const live: Live = {
    names: new Map(),
    ask: vi.fn(),
    open: vi.fn(),
    draw: ({ words }) => words,
    follow: () => null,
    choose
  }
  const Page: FC = () => {
    const [text, setText] = useState(start)
    return (
      <LiveContext value={live}>
        <Editor
          label="Text"
          text={text}
          onChange={(text) => {
            change(text)
            setText(text)
          }}
          level={2}
          placeholder="Write."
          maxLength={5000}
          hasTemplates
          isPage
        />
      </LiveContext>
    )
  }
  render(<Page />)
  return { change, choose }
}

const offer = () => screen.queryByRole('region', { name: 'Start' })

it('should offer templates until something is written, and again once that was undone', async () => {
  const { change } = show()
  await user.click(screen.getByRole('button', { name: /^Plan/ }))

  expect(offer()).toBeNull()
  expect(change.mock.lastCall![0]).toMatch(/^## Goal/)
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Text' }))

  fireEvent.keyDown(document.activeElement!, { key: 'z', ctrlKey: true })
  expect(offer()).not.toBeNull()
  expect(change.mock.lastCall![0]).toBe('')
})

it('should offer nothing over a text that is there', () => {
  show('Here.')

  expect(offer()).toBeNull()
})

it('should put a table, a diagram or something of Strander into an empty text', async () => {
  const { change, choose } = show()
  await user.click(screen.getByRole('button', { name: /^Something of Strander/ }))

  expect(choose).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(change.mock.lastCall![0]).toBe('[price.ts](strander://code/shop/src/price.ts#L1-L6)'))
})

it.each([
  ['Table', /^\|/],
  ['Diagram', /^```mermaid/]
])('should begin with a part: %s', async (name, text) => {
  const { change } = show()
  await user.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))

  expect(change.mock.lastCall![0]).toMatch(text)
})

it('should ask for the lines of a file in each step of a walkthrough, and show them in that step', async () => {
  const { change, choose } = show()
  await user.click(screen.getByRole('button', { name: /^Walkthrough/ }))
  const lines = () => screen.queryAllByRole('button', { name: 'Lines of a file' })

  expect(lines()).toHaveLength(3)
  await user.click(lines()[1])
  expect(choose).toHaveBeenCalledOnce()
  await vi.waitFor(() =>
    expect(change.mock.lastCall![0]).toContain('**Then**\n\n   [price.ts](strander://code/shop/src/price.ts#L1-L6)')
  )
  expect(lines()).toHaveLength(2)
})
