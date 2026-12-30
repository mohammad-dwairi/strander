import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Hint } from '../hint'

beforeEach(() => vi.useFakeTimers())

afterEach(() => vi.useRealTimers())

const rest = () => {
  act(() => {
    vi.advanceTimersByTime(1000)
  })
}

it('should show all of a text that is cut while the pointer rests on it', () => {
  render(<Hint text="A long title">A long title</Hint>)
  const place = screen.getByText('A long title')
  fireEvent.pointerEnter(place)
  rest()
  expect(screen.queryByRole('tooltip')).toBeNull()

  // Nothing is laid out here.
  Object.defineProperty(place, 'scrollWidth', { value: 200 })
  fireEvent.pointerEnter(place)
  rest()
  expect(screen.getByRole('tooltip').textContent).toBe('A long title')
  fireEvent.pointerLeave(place)
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('should always show what says more than is there', () => {
  render(
    <Hint text="checkout, speed" saysMore>
      +1
    </Hint>
  )

  fireEvent.pointerEnter(screen.getByText('+1'))
  rest()

  expect(screen.getByRole('tooltip').textContent).toBe('checkout, speed')
})
