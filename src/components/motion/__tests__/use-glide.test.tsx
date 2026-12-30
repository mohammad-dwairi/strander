import { render } from '@testing-library/react'
import { type FC, useEffect } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { useGlide } from '../use-glide'

/** jsdom lays nothing out, so each row stands where it is in the list. */
const ROW = 20

let isCalm = false
let glided: Record<string, string>

beforeEach(() => {
  isCalm = false
  glided = {}
  vi.stubGlobal('matchMedia', () => ({ matches: isCalm }))
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { left: 0, top: [...this.parentElement!.children].indexOf(this) * ROW } as DOMRect
  })
  HTMLElement.prototype.animate = function (this: HTMLElement, frames) {
    glided[this.id] = String((frames as Keyframe[])[0].transform)
    return {} as Animation
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLElement.prototype, 'animate')
})

type Note = ReturnType<typeof useGlide>

const kept: { note?: Note } = {}

const keep = (note: Note) => {
  kept.note = note
}

const List: FC<{ readonly names: string }> = ({ names }) => {
  const note = useGlide(() => new Map([...document.querySelectorAll('li')].map((row) => [row.id, row])))
  useEffect(() => keep(note))
  return (
    <ul>
      {[...names].map((name) => (
        <li key={name} id={name} />
      ))}
    </ul>
  )
}

const move = (dropped?: Parameters<Note>[0]) => {
  const { rerender } = render(<List names="abc" />)
  kept.note?.(dropped)
  // Something else is drawn before the change is there.
  rerender(<List names="abc" />)
  expect(glided).toEqual({})
  rerender(<List names="bca" />)
}

it('should let each thing glide from where it was', () => {
  move()
  expect(glided).toEqual({ a: 'translate(0px, -40px)', b: 'translate(0px, 20px)', c: 'translate(0px, 20px)' })
})

it('should let what was dropped glide from the pointer', () => {
  move({ name: 'a', at: { left: 7, top: 50 } })
  expect(glided.a).toBe('translate(7px, 10px)')
})

it('should move only the others when nobody knows where it was dropped', () => {
  move({ name: 'a' })
  expect(Object.keys(glided)).toEqual(['b', 'c'])
})

it('should move nothing for who asked for less motion', () => {
  isCalm = true
  move()
  expect(glided).toEqual({})
})

it('should move nothing when nobody changed the order there', () => {
  const { rerender } = render(<List names="abc" />)
  rerender(<List names="cab" />)
  expect(glided).toEqual({})
})
