import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { renderHook, waitFor } from '@testing-library/react'
import type { FC, PropsWithChildren } from 'react'
import { expect, it } from 'vitest'

import { useCodeFolders } from '../queries/use-code-folders'

const codebase = { workspaceId: 'w', projectId: 'p', id: 'c' }

it('should have the rows at once when the panel opens again', async () => {
  const top = { path: '', entries: [{ name: 'src', isFolder: true, isPackage: false }], isCut: false }
  mockIPC(() => [top])
  const cache = new QueryClient()
  const Around: FC<PropsWithChildren> = ({ children }) => (
    <QueryClientProvider client={cache}>{children}</QueryClientProvider>
  )
  const open = () => renderHook(() => useCodeFolders(codebase, []), { wrapper: Around })
  const first = open()
  await waitFor(() => expect(first.result.current.data).toEqual([top]))
  first.unmount()
  // A query that is not kept goes a moment after nothing shows it.
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(open().result.current.data).toEqual([top])
})
