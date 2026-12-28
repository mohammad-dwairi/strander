import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Tool } from './controls'

/** How long the controls stay once the pointer rests, in milliseconds. */
const REST = 2500

/** How near the lower edge the pointer brings the controls while it points or draws, in pixels. */
const NEAR = 110

/** What the pointer does over a screen: it moves the dot, which goes on `dot`, and wakes the controls. */
export const usePointer = (tool?: Tool) => {
  const [isAwake, setAwake] = useState(false)
  const dot = useRef<HTMLDivElement>(null)
  const pointer = useRef({ x: -100, y: -100 })
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined)

  const placeDot = () => {
    const { x, y } = pointer.current
    if (dot.current) {
      dot.current.style.transform = `translate(${x}px, ${y}px)`
    }
  }
  useLayoutEffect(placeDot, [tool])
  useEffect(() => () => clearTimeout(rest.current), [])

  const onPointerMove = (event: PointerEvent) => {
    const { clientX: x, clientY: y, buttons, target } = event
    const { current: before } = pointer
    // The browser also tells of a pointer that stands still while what is under it changes.
    if (x === before.x && y === before.y) {
      return
    }
    pointer.current = { x, y }
    placeDot()
    if (buttons > 0) {
      return
    }
    clearTimeout(rest.current)
    const isWanted = !tool || y > window.innerHeight - NEAR
    setAwake(isWanted)
    const isOnControls = (target as Element).closest('[role=toolbar]')
    if (isWanted && !isOnControls) {
      rest.current = setTimeout(() => setAwake(false), REST)
    }
  }
  return { dot, isAwake, onPointerMove }
}
