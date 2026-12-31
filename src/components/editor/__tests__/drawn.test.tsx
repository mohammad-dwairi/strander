import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type FC, useEffect, useState } from 'react'
import { expect, it } from 'vitest'

import { type Live, LiveContext } from '@components/links'
import { Editor } from '../editor'

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null

const user = userEvent.setup()

it('should draw a live part again only when it changed, and not with every key', async () => {
  let drawn = 0
  const Part: FC<{ readonly words: string }> = ({ words }) => {
    drawn += 1
    return <span data-testid="part">{words}</span>
  }
  const live: Live = {
    names: new Map(),
    ask: () => undefined,
    open: () => undefined,
    draw: ({ words }) => <Part words={words} />,
    follow: () => null,
    choose: () => Promise.resolve(undefined)
  }
  const links = ['a', 'b', 'c'].map(
    (name) => `[Plan ${name}](strander://item/0193b5e2-7c4a-7d3e-9f21-00000000000${name})`
  )
  const Page: FC = () => {
    const [text, setText] = useState(['Start', ...links].join('\n\n'))
    return (
      <LiveContext value={live}>
        <Editor label="Text" text={text} onChange={setText} level={2} placeholder="Write." maxLength={1000} />
      </LiveContext>
    )
  }
  render(<Page />)
  await waitFor(() => expect(screen.getAllByTestId('part')).toHaveLength(3))
  await user.click(screen.getByText('Start'))
  const before = drawn

  await user.keyboard('Go on{ArrowLeft}')

  expect(screen.getByRole('textbox', { name: 'Text' }).textContent).toContain('Go onStart')
  expect(drawn).toBe(before)
})

it('should keep what is drawn when a drawing above it goes', async () => {
  let made = 0
  const Part: FC = () => {
    useEffect(() => void (made += 1), [])
    return <span data-testid="part" />
  }
  const live: Live = {
    names: new Map(),
    ask: () => undefined,
    open: () => undefined,
    draw: () => <Part />,
    follow: () => null,
    choose: () => Promise.resolve(undefined)
  }
  const parts = ['a', 'b', 'c'].map((name) => `[${name}](strander://item/0193b5e2-7c4a-7d3e-9f21-00000000000${name})`)
  const page = (text: string) => (
    <LiveContext value={live}>
      <Editor label="Text" text={text} onChange={() => {}} level={2} placeholder="Write." maxLength={1000} />
    </LiveContext>
  )
  const { rerender } = render(page(parts.join('\n\n')))
  await waitFor(() => expect(screen.getAllByTestId('part')).toHaveLength(3))

  rerender(page(parts.slice(1).join('\n\n')))

  await waitFor(() => expect(screen.getAllByTestId('part')).toHaveLength(2))
  expect(made).toBe(3)
})
