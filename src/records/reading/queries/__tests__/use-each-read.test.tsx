import { QueryClient, QueryClientProvider, type UseQueryResult } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'

import { useEachRead } from '../use-each-read'

interface Named {
  readonly name: string
}

const read = vi.fn((name: string) => Promise.resolve(name.toUpperCase()))

const queryOf = ({ name }: Named) => ({ queryKey: ['named', name], queryFn: () => read(name), staleTime: Infinity })

const knownOf = ({ data }: UseQueryResult<string>) => ({ text: data })

it('should give what is known in the order that was asked, and read equal ones once', async () => {
  const client = new QueryClient()
  const first = [{ name: 'b' }, undefined, { name: 'a' }, { name: 'b' }]
  const { result, rerender } = renderHook(({ asked }) => useEachRead(asked, queryOf, knownOf), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
    initialProps: { asked: first }
  })
  expect(result.current).toEqual([{ text: undefined }, undefined, { text: undefined }, { text: undefined }])

  await waitFor(() => expect(result.current).toEqual([{ text: 'B' }, undefined, { text: 'A' }, { text: 'B' }]))
  expect(read.mock.calls).toEqual([['b'], ['a']])

  const before = result.current
  rerender({ asked: first })
  expect(result.current).toBe(before)

  rerender({ asked: [undefined, { name: 'a' }, { name: 'b' }] })
  expect(result.current).toEqual([undefined, { text: 'A' }, { text: 'B' }])
  expect(read).toHaveBeenCalledTimes(2)
})
