import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'

import type { CodeFolders } from '@ipc/types/code-folders'
import { useLinkedEntries } from '../use-linked-entries'

it('should keep what is on screen while a folder opens', async () => {
  let goOn = () => {}
  mockIPC(async (_, payload) => {
    const { folders } = (payload as { args: CodeFolders }).args
    if (folders.length > 1) {
      await new Promise<void>((resolve) => (goOn = resolve))
    }
    return folders.map((path) => ({ path, entries: [], isCut: false }))
  })
  const client = new QueryClient()
  const linked = [{ id: 'a', folder: '/Users/someone/a', createdAt: '2026-12-01T08:00:00Z' }]
  const place = { workspaceId: 'w', projectId: 'p' }
  const { result, rerender } = renderHook(({ open }) => useLinkedEntries(place, linked, new Set(open)), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
    initialProps: { open: ['a'] }
  })
  const paths = () => result.current.folders.map(({ path }) => path)
  await waitFor(() => expect(paths()).toEqual(['', 'a']))

  rerender({ open: ['a', 'a/sub'] })
  expect(paths()).toEqual(['', 'a'])
  rerender({ open: ['a', 'a/sub'] })
  expect(paths()).toEqual(['', 'a'])
  await waitFor(() => {
    goOn()
    expect(paths()).toEqual(['', 'a', 'a/sub'])
  })
})
