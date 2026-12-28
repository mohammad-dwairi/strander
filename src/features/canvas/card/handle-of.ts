import type { Handle } from '@records/canvas'

export const handles: readonly (Handle & { readonly name: string })[] = [
  { name: 'n', x: 0, y: -1 },
  { name: 'e', x: 1, y: 0 },
  { name: 's', x: 0, y: 1 },
  { name: 'w', x: -1, y: 0 },
  { name: 'nw', x: -1, y: -1 },
  { name: 'ne', x: 1, y: -1 },
  { name: 'se', x: 1, y: 1 },
  { name: 'sw', x: -1, y: 1 }
]

export const handleOf = (name: string): Handle => handles.find((handle) => handle.name === name)!
