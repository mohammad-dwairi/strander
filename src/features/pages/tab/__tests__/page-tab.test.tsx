import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import type { Activity } from '@ipc/types/activity'
import type { Item } from '@ipc/types/item'
import { createWritings } from '@records/item/writing/writings'
import { PageTab } from '../page-tab'

// Nothing is laid out here, so nothing is above the page or below it.
document.elementFromPoint = () => null

const place = { workspaceId: 'acme', projectId: null, id: 'page' }

const itemOf = (title: string, html: string, revision: number): Item => ({
  id: place.id,
  projectId: null,
  folderId: null,
  place: 1,
  revision,
  details: { title, content: { kind: 'page', html } },
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
})

const CHANGED: Activity = {
  id: 1,
  app: 'Codex',
  projectId: null,
  place: { in: 'item', id: place.id, kind: 'page', title: 'Load times' },
  did: { do: 'change', parts: ['content'] },
  undoneBy: null,
  isKept: false,
  at: '2026-12-01T09:00:00Z'
}

const ONE = '<script>one()</script>'

const TWO = '<script>two()</script>'

it('should never run code that was written after the person pressed Run', async () => {
  const ran: number[] = []
  mockIPC((command, payload) => {
    const { args } = payload as { args: { revision: number } }
    if (command === 'run_page') {
      ran.push(args.revision)
    }
    return command === 'list_activity' ? [CHANGED] : null
  })
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } }
  })
  const write = (...of: Parameters<typeof itemOf>) =>
    cache.setQueryData(['item', place.workspaceId, place.projectId, place.id], itemOf(...of))
  write('Load times', ONE, 1)
  const writings = createWritings({
    read: vi.fn(),
    save: vi.fn(),
    discard: vi.fn()
  })
  render(
    <QueryClientProvider client={cache}>
      <PageTab place={place} isFileShown={false} onShowPage={() => {}} isTurned={false} writings={writings} />
    </QueryClientProvider>
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Run' }))
  await waitFor(() => expect(ran).toEqual([1]))

  // Another name is no other code.
  act(() => void write('Times', ONE, 2))
  await waitFor(() => expect(ran).toEqual([1, 2]))
  screen.getByRole('button', { name: 'Stop' })

  act(() => void write('Times', TWO, 3))
  await screen.findByRole('button', { name: 'Run' })
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toMatch(/^Stopped: the page changedCodex, on 1 December/)
  )
  act(() => void write('Times', ONE, 4))
  await screen.findByRole('button', { name: 'Run' })
  expect(ran).toEqual([1, 2])
})
