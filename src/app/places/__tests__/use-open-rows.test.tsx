import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'

import { useOpenRows } from '../use-open-rows'

beforeEach(() => localStorage.clear())

it('should tell the folders of a workspace from those of the project that has the same id', () => {
  const ofWorkspace = renderHook(() => useOpenRows('one'))
  act(() => ofWorkspace.result.current.setOpen(new Set(['notes'])))
  const ofProject = renderHook(() => useOpenRows('one', 'one'))
  act(() => ofProject.result.current.setOpen(new Set(['research'])))

  const again = renderHook(() => useOpenRows('one'))
  expect([...again.result.current.open]).toEqual(['notes'])
})
