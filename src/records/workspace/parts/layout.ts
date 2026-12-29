import type { PartId, PartSize, PlacedPart } from './parts'

/** How the person arranged the page of a workspace. */
export interface PageLayout {
  /** The parts on it, from its top. */
  readonly parts: readonly PlacedPart[]
  /** The ones that were taken off. */
  readonly off: readonly PartId[]
}

export const takeOff = ({ parts, off }: PageLayout, id: PartId): PageLayout => ({
  parts: parts.filter((part) => part.id !== id),
  off: [...off.filter((other) => other !== id), id]
})

/** Puts a part back at the end of the page, as small as it can be. */
export const putBack = ({ parts, off }: PageLayout, id: PartId): PageLayout => ({
  parts: [...parts.filter((part) => part.id !== id), { id, size: 'small' }],
  off: off.filter((other) => other !== id)
})

export const resize = ({ parts, off }: PageLayout, id: PartId, size: PartSize): PageLayout => ({
  parts: parts.map((part) => (part.id === id ? { id, size } : part)),
  off
})

/** Moves a part to a place among the others, or as near to it as there is one. */
export const moveTo = ({ parts, off }: PageLayout, id: PartId, at: number): PageLayout => {
  const part = parts.find((part) => part.id === id)
  const others = parts.filter((part) => part.id !== id)
  return part ? { parts: others.toSpliced(Math.max(0, at), 0, part), off } : { parts, off }
}
