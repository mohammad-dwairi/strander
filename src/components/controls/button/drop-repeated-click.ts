import type { MouseEvent } from 'react'

/**
 * Drops the second click of a double-click, where the first one brings other controls under the pointer: the second would
 * press one of them. A press by the keyboard or by assistive technology has a `detail` of 0.
 */
export const dropRepeatedClick = (event: MouseEvent) => {
  if (event.detail <= 1) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
}
