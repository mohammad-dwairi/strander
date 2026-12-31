import { render } from '@testing-library/react'
import type { FC } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { useSlideIn } from '../slide-in'

let isCalm = false
const animate = vi.fn()

beforeEach(() => {
  isCalm = false
  animate.mockClear()
  vi.stubGlobal('matchMedia', () => ({ matches: isCalm }))
  HTMLElement.prototype.animate = animate
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(HTMLElement.prototype, 'animate')
})

const Panel: FC<{ readonly name?: string; readonly tab?: string }> = ({ name, tab }) => {
  useSlideIn({ side: 'left', find: () => document.querySelector('aside'), isThere: !!name, beside: tab })
  return name && <aside>{name}</aside>
}

it('should slide a panel in when there was none', () => {
  const { rerender } = render(<Panel />)
  rerender(<Panel name="Contents" />)
  expect(animate).toHaveBeenCalledOnce()
})

it('should move nothing but the transform, which WebKit draws out of step with anything else', () => {
  const { rerender } = render(<Panel />)
  rerender(<Panel name="Contents" />)
  const [frames] = animate.mock.lastCall as [readonly object[]]
  expect(frames.flatMap(Object.keys)).toEqual(['transform', 'transform'])
})

it('should have a panel there at once when the window opens, and when it takes the place of another', () => {
  const { rerender } = render(<Panel name="Contents" />)
  rerender(<Panel name="Code" />)
  expect(animate).not.toHaveBeenCalled()
})

it('should have a panel there at once with another tab', () => {
  const { rerender } = render(<Panel tab="one" />)
  rerender(<Panel tab="two" name="Details" />)
  expect(animate).not.toHaveBeenCalled()
})

it('should not move for who asked for less motion', () => {
  isCalm = true
  const { rerender } = render(<Panel />)
  rerender(<Panel name="Contents" />)
  expect(animate).not.toHaveBeenCalled()
})
