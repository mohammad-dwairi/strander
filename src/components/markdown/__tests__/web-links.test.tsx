import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { type Live, LiveContext, OpenWebContext } from '@components/links'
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

it('should open nothing but the web in a text of GitHub, and always say the site', async () => {
  const openWeb = vi.fn()
  const words = [
    '[https://bank.invalid](https://web.invalid/a)',
    '[Run](javascript:alert(1))',
    '[Sign in](https://bank.invalid@web.invalid)',
    '[Item](strander://item/01a2cd20-5f5b-7000-8000-000000000001)',
    '<a href="https://web.invalid/b" onclick="alert(1)">B</a>',
    '<!-- link: card -->\n[Card](https://web.invalid/c)'
  ].join('\n\n')
  const { container } = render(
    <OpenWebContext value={openWeb}>
      <Markdown text={words} level={3} from="github" />
    </OpenWebContext>
  )

  await screen.findByText(/Run/)
  expect(screen.getAllByRole('button').map((link) => link.textContent)).toEqual(['https://bank.invalid', 'B', 'Card'])
  expect(container.textContent).toContain('https://bank.invalid (web.invalid)')
  await userEvent.click(screen.getByRole('button', { name: 'Card' }))
  expect(openWeb.mock.calls).toEqual([['https://web.invalid/c']])
})

it('should have the site pressed when more than words is in a link', async () => {
  const openWeb = vi.fn()
  const { container } = render(
    <OpenWebContext value={openWeb}>
      <Markdown text="[![Built](https://web.invalid/badge.svg)](https://web.invalid/build)" level={3} from="github" />
    </OpenWebContext>
  )

  const link = await screen.findByRole('button', { name: '(web.invalid)' })
  expect(container.querySelector('button button')).toBeNull()
  await userEvent.click(link)
  expect(openWeb.mock.calls).toEqual([['https://web.invalid/build']])
})
