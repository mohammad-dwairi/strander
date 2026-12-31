import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { useNow } from '../use-now'

afterEach(() => {
  vi.useRealTimers()
})

it('should be the next day as soon as midnight is there, and turn with each minute after it', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 23, 59, 20) })
  const { result } = renderHook(useNow)

  act(() => void vi.advanceTimersByTime(39_000))
  expect(result.current.getDate()).toBe(30)

  act(() => void vi.advanceTimersByTime(1_000))
  expect(result.current).toEqual(new Date(2026, 11, 31, 0, 0))

  act(() => void vi.advanceTimersByTime(60_000))
  expect(result.current).toEqual(new Date(2026, 11, 31, 0, 1))
})
