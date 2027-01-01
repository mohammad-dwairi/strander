import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ZoomLevel } from '../zoom-level'

beforeEach(() => vi.useFakeTimers())

afterEach(() => vi.useRealTimers())

const hintOf = (words: string) => {
  fireEvent.pointerEnter(screen.getByText(words))
  act(() => {
    vi.advanceTimersByTime(1000)
  })
  return screen.getByRole('tooltip').textContent
}

it('should say how large it is, and what a press does', () => {
  const onPress = vi.fn()
  render(<ZoomLevel label="Actual size" scale={0.804} onPress={onPress} />)

  fireEvent.click(screen.getByRole('button', { name: 'Actual size, now 80%' }))

  expect(onPress).toHaveBeenCalledOnce()
  expect(hintOf('80%')).toBe('Actual size')
})

it('should name the keys that do the same in its tooltip alone', () => {
  render(<ZoomLevel label="Reset zoom" keysOf="zoomReset" scale={1} onPress={() => {}} />)

  expect(screen.getByRole('button', { name: 'Reset zoom, now 100%' })).toBeTruthy()
  expect(hintOf('100%')).toMatch(/^Reset zoom \S+$/)
})
