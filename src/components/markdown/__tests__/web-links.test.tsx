import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { type Live, LiveContext } from '@components/links'
import { Markdown } from '../markdown'

afterEach(cleanup)

const text = [
  'Read [Raft](https://web.invalid/raft).',
  '<!-- link: card -->\n[The paper](https://web.invalid/paper)',
  '<!-- walkthrough -->\n1. **Look**\n\n   <!-- link: card -->\n   [The code](https://web.invalid/code)'
].join('\n\n')

const live = (openWeb?: Live['openWeb']): Live => ({
  names: new Map(),
  ask: () => undefined,
  open: () => undefined,
  openWeb,
  draw: ({ href, as }) => <span data-testid="part">{`${as} ${href}`}</span>,
  follow: () => null,
  choose: () => Promise.resolve(undefined)
})

const draw = (value?: Live) =>
  render(
    <LiveContext value={value}>
      <Markdown text={text} level={2} />
    </LiveContext>
  )

it('should open the browser in the text of an item, and only by a press', async () => {
  const openWeb = vi.fn()
  draw(live(openWeb))
  const link = await screen.findByRole('button', { name: 'Raft' })

  expect(openWeb).not.toHaveBeenCalled()
  expect(link.title).toBe('Open https://web.invalid/raft in your browser')
  expect(link.nextSibling?.textContent).toBe(' (web.invalid)')
  await userEvent.click(link)
  expect(openWeb.mock.calls).toEqual([['https://web.invalid/raft']])
})

it('should draw what the comment above a link says, also in a step', async () => {
  draw(live(vi.fn()))

  expect((await screen.findAllByTestId('part')).map((part) => part.textContent)).toEqual([
    'card https://web.invalid/paper',
    'card https://web.invalid/code'
  ])
})

it('should say the whole address where nobody can press it', async () => {
  const { container } = draw()

  await screen.findByText(/Read/)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.queryByTestId('part')).toBeNull()
  expect(container.textContent).toContain('Raft (https://web.invalid/raft)')
  expect(container.textContent).toContain('The paper (https://web.invalid/paper)')
  expect(container.textContent).not.toContain('<!--')
})

it('should say no address twice when the words are code or bold', async () => {
  const { container } = render(
    <Markdown
      text="A [`src/a.ts`](strander://code/shop/src/a.ts) and [**https://web.invalid/a**](https://web.invalid/a)."
      level={2}
    />
  )

  await screen.findByText(/A/)
  expect(container.textContent).toBe('A src/a.ts and https://web.invalid/a.')
})
