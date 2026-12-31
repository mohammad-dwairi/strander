import { createListeners } from '@components/listeners'

/** A box on the screen. */
interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** A ticket on its way with the pointer. */
export interface Drag {
  readonly id: string
  readonly name: string
  /** Where on the ticket the pointer holds it, and how wide it is. */
  readonly grab: { readonly x: number; readonly y: number; readonly width: number }
  readonly x: number
  readonly y: number
  /** The target under the pointer, and the line where the ticket goes in it. */
  readonly target?: Box
  readonly line?: Omit<Box, 'height'>
}

/**
 * Where a dragged ticket is by now, for what is drawn over the page alone. It is no state of the view that has the
 * tickets, so a move of the pointer never draws these again.
 */
export const createShownDrag = () => {
  let drag: Drag | undefined
  const { subscribe, tell } = createListeners()
  return {
    subscribe,
    get: () => drag,
    set: (next?: Drag) => {
      drag = next
      tell()
    }
  }
}

export type ShownDrag = ReturnType<typeof createShownDrag>
