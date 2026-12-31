import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { LinkedEntryTo } from '@ipc/types/linked-entry-to'
import { type CodeFiles, useCreateCodeFiles } from '@records/codebase'
import { type EntryOnMac, folderTabId } from '@records/linked-folder'
import { useEntries } from '../use-entries'

const linkedAs = (id: string) => ({ id, folder: `/Users/someone/${id}`, createdAt: '2026-12-01T08:00:00Z' })

const at = (folderId: string, path = ''): EntryOnMac => ({ folderId, path })

const place = (projectId: string) => ({ workspaceId: 'w', projectId })

/** Lets the moves that the core was asked for go on, one after another. */
let moves: (() => void)[]

let isTaken: boolean

beforeEach(() => {
  moves = []
  isTaken = false
  mockIPC(async (command, payload) => {
    if (command !== 'move_linked_entry' && command !== 'copy_linked_entry') {
      return undefined
    }
    const { path, into } = (payload as { args: LinkedEntryTo }).args
    await new Promise<void>((resolve) => moves.push(resolve))
    if (isTaken) {
      throw { kind: 'user', code: 'code.exists', message: '' }
    }
    return (into && `${into}/`) + path.slice(path.lastIndexOf('/') + 1)
  })
})

const show = () => {
  const client = new QueryClient()
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result: made } = renderHook(useCreateCodeFiles, { wrapper })
  const files: CodeFiles = made.current
  const dropped = vi.spyOn(files, 'dropFiles')
  const renamed: ((id: string) => string)[] = []
  const first = { projectId: 'p', linked: [linkedAs('a'), linkedAs('b')] }
  const { result, rerender } = renderHook(
    ({ projectId, linked }) =>
      useEntries({
        place: place(projectId),
        linked,
        files,
        onGone: () => {},
        onMoved: (nameOf) => renamed.push(nameOf)
      }),
    { wrapper, initialProps: first }
  )
  /** The id of a tab once everything went. */
  const tabNow = (entry: EntryOnMac) => renamed.reduce((id, nameOf) => nameOf(id), folderTabId(entry))
  const goOn = async (count: number) => {
    await waitFor(() => expect(moves.length).toBeGreaterThanOrEqual(count))
    await act(async () => moves.forEach((go) => go()))
  }
  return { result, rerender, first, tabNow, dropped, goOn }
}

describe('the entries of linked folders', () => {
  it('should go along with every move, also when another begins before it is over', async () => {
    const { result, tabNow, goOn } = show()
    act(() => result.current.move([at('a', 'one.txt')], at('b')))
    act(() => result.current.move([at('a', 'two.txt')], at('b')))
    await goOn(2)

    await waitFor(() => expect(tabNow(at('a', 'one.txt'))).toBe(folderTabId(at('b', 'one.txt'))))
    expect(tabNow(at('a', 'two.txt'))).toBe(folderTabId(at('b', 'two.txt')))
  })

  it('should leave a file open that was in that folder already', async () => {
    const { result, dropped, goOn } = show()
    act(() => result.current.move([at('a', 'sub/one.txt'), at('b', 'two.txt')], at('b')))
    await goOn(1)
    await goOn(2)

    await waitFor(() => expect(dropped).toHaveBeenCalled())
    expect(dropped.mock.calls.map(([id]) => id)).toEqual(['a'])
  })

  it('should keep a folder open that has another way now, and the one it is in', () => {
    const { result } = show()
    act(() => result.current.changeFolders((open) => new Set([...[...open].filter((id) => id !== 'b'), 'a/old'])))
    act(() => result.current.follow([{ from: at('a', 'old'), to: at('b', 'new') }]))

    expect([...result.current.open].sort()).toEqual(['a', 'b', 'b/new'])
  })

  it('should keep what was copied, and what did not go, for the project that it is of', async () => {
    const { result, rerender, first, goOn } = show()
    isTaken = true
    act(() => result.current.copy([at('a', 'one.txt')]))
    act(() => result.current.move([at('a', 'one.txt')], at('b')))
    await goOn(1)
    await waitFor(() => expect(result.current.problem).toContain('one.txt'))

    rerender({ projectId: 'q', linked: [linkedAs('c')] })
    expect(result.current.problem).toBeUndefined()
    expect(result.current.canPaste).toBe(false)
    rerender(first)
    expect(result.current.problem).toContain('one.txt')
    expect(result.current.canPaste).toBe(true)
  })
})
