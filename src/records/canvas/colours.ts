import type { CanvasColour } from '@ipc/types/canvas-colour'

/** What a node or a line can have, and none first. */
export const colours: readonly {
  readonly id: CanvasColour | null
  readonly name: string
}[] = [
  { id: null, name: 'None' },
  { id: 'red', name: 'Red' },
  { id: 'orange', name: 'Orange' },
  { id: 'yellow', name: 'Yellow' },
  { id: 'green', name: 'Green' },
  { id: 'cyan', name: 'Cyan' },
  { id: 'purple', name: 'Purple' }
]
