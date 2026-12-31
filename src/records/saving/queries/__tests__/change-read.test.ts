import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'

import { changeRead } from '../change-read'

const queryKey = ['tickets']

/** What a view reads, whose reads are answered one by one. */
const read = async () => {
  const cache = new QueryClient()
  const answers: ((read: string[]) => void)[] = []
  const queryFn = vi.fn(() => new Promise<string[]>((resolve) => answers.push(resolve)))
  new QueryObserver(cache, { queryKey, queryFn }).subscribe(() => {})
  answers[0](['one'])
  await vi.waitFor(() => expect(cache.getQueryData(queryKey)).toEqual(['one']))
  return { cache, queryFn, answers }
}

it('should write into what is read, and not read it again', async () => {
  const { cache, queryFn } = await read()

  await changeRead<string[]>(cache, queryKey, (all) => all && [...all, 'two'])

  expect(cache.getQueryData(queryKey)).toEqual(['one', 'two'])
  expect(queryFn).toHaveBeenCalledOnce()
})

it('should read again what somebody else changed, when it stops the read of that', async () => {
  const { cache, queryFn, answers } = await read()
  void cache.invalidateQueries({ queryKey })
  expect(queryFn).toHaveBeenCalledTimes(2)

  await changeRead<string[]>(cache, queryKey, (all) => all && [...all, 'two'])
  answers[1](['one', 'theirs'])
  expect(cache.getQueryData(queryKey)).toEqual(['one', 'two'])

  expect(queryFn).toHaveBeenCalledTimes(3)
  answers[2](['one', 'theirs', 'two'])
  await vi.waitFor(() => expect(cache.getQueryData(queryKey)).toEqual(['one', 'theirs', 'two']))
})
