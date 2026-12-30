import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { renderHook, waitFor } from '@testing-library/react'
import type { FC, PropsWithChildren } from 'react'
import { describe, expect, it } from 'vitest'

import type { Activity } from '@ipc/types/activity'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { ChangeRef } from '@ipc/types/change-ref'
import { AgentWork } from '../agent-work'
import { useFreshNodes } from '../use-fresh-nodes'

const now = new Date('2026-12-29T18:44:30')

const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString()

const card = (id: string, text: string): CanvasNode => ({
  ...{ type: 'text', id, text, colour: null },
  ...{ x: 0, y: 0, width: 200, height: 100 }
})

const canvas = (...nodes: CanvasNode[]) => ({
  title: 'The flow',
  content: { kind: 'canvas', nodes, edges: [], background: 'dots' }
})

/** The last first, as the core tells them. */
const changes = [
  {
    ...{ id: 2, app: 'Codex', at: minutesAgo(1) },
    ...{ before: canvas(card('a', 'One')), after: canvas(card('a', 'Two'), card('c', 'New')) }
  },
  {
    ...{ id: 1, app: 'Claude Code', at: minutesAgo(10) },
    ...{ before: canvas(), after: canvas(card('a', 'One'), card('b', 'Kept')) }
  }
]

const done = changes.map(({ id, app, at }): Activity => ({
  ...{ id, app, at, projectId: null, undoneBy: null, isKept: false },
  place: { in: 'item', id: 'flow', kind: 'canvas', title: 'The flow' },
  did: { do: 'change', parts: [] }
}))

const Around: FC<PropsWithChildren> = ({ children }) => (
  <QueryClientProvider client={new QueryClient()}>
    <AgentWork value={{ workspaceId: 'acme', now, agents: [], done, claims: [] }}>{children}</AgentWork>
  </QueryClientProvider>
)

describe('the cards that apps have just changed', () => {
  it('should each have the name of the app that was the last at it, and when', async () => {
    mockIPC((_, payload) => {
      const { id } = (payload as { args: ChangeRef }).args
      const { app, at, before, after } = changes.find((change) => change.id === id)!
      return { app, at, states: { of: 'item', before, after } }
    })
    const { result } = renderHook(() => useFreshNodes('flow'), { wrapper: Around })

    await waitFor(() => expect(result.current.size).toBe(3))
    expect(Object.fromEntries(result.current)).toEqual({
      a: 'Codex, just now',
      c: 'Codex, just now',
      b: 'Claude Code, 18:34'
    })
  })
})
