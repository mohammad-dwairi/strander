import { MOST_IN_ROW, type PartId, type PartSize, type PlacedPart, type Row } from './parts'

/** How the person arranged the page of a workspace. */
export interface PageLayout {
  /** The rows of parts on it, from its top. None is empty. */
  readonly rows: readonly Row[]
  /** The ones that were taken off. */
  readonly off: readonly PartId[]
}

/** Where a part can go: into a row before the part that is at a place there, or without a place into a new row before that one. */
export interface Spot {
  readonly row: number
  readonly at?: number
}

export type Step = 'left' | 'right' | 'up' | 'down'

/** The size of each part of a row, by how many share it. */
const sizes: readonly PartSize[] = ['large', 'medium', 'small']

/** The parts that are shown, in their order. Those of a row share it equally, so one that is not shown leaves its room to them. */
export const partsOf = ({ rows }: PageLayout, isShown: (id: PartId) => boolean = () => true): readonly PlacedPart[] =>
  rows.flatMap((row) => {
    const shown = row.filter(isShown)
    return shown.map((id) => ({ id, size: sizes[shown.length - 1] }))
  })

export const takeOff = ({ rows, off }: PageLayout, id: PartId): PageLayout => ({
  rows: rows.map((row) => row.filter((other) => other !== id)).filter((row) => row.length > 0),
  off: [...off.filter((other) => other !== id), id]
})

/** Whether a part can stand in a row, where it may be already. */
const hasRoom = (row: Row, id: PartId) => row.filter((other) => other !== id).length < MOST_IN_ROW

/** Puts a part at a spot, from elsewhere on the page or from off it. Gives the same layout when that changes nothing or the row is full. */
export const moveTo = (layout: PageLayout, id: PartId, { row: to, at }: Spot): PageLayout => {
  const { rows, off } = layout
  if (at !== undefined && !hasRoom(rows[to], id)) {
    return layout
  }
  const without = (row: Row) => row.filter((other) => other !== id)
  const moved =
    at === undefined
      ? [...rows.slice(0, to).map(without), [id], ...rows.slice(to).map(without)]
      : rows.map((row, index) =>
          index === to ? [...without(row.slice(0, at)), id, ...without(row.slice(at))] : without(row)
        )
  const next = { rows: moved.filter((row) => row.length > 0), off: off.filter((other) => other !== id) }
  return JSON.stringify(next) === JSON.stringify(layout) ? layout : next
}

/** Puts a part back at the end of the page, in a row of its own. */
export const putBack = (layout: PageLayout, id: PartId): PageLayout => moveTo(layout, id, { row: layout.rows.length })

/** Where a part is: its row and its place there. */
export const spotOf = ({ rows }: PageLayout, id: PartId) => {
  const row = rows.findIndex((row) => row.includes(id))
  return { row, at: rows[row]?.indexOf(id) ?? -1 }
}

/**
 * Moves a part by one step. To the sides it stays in its row. Up and down it leaves a row that it shares for one of its own, and
 * from there it goes into the next row, or past one that is full.
 */
export const moveBy = (layout: PageLayout, id: PartId, step: Step): PageLayout => {
  const { rows } = layout
  const { row, at } = spotOf(layout, id)
  if (step === 'left' || step === 'right') {
    return moveTo(layout, id, { row, at: step === 'left' ? Math.max(0, at - 1) : at + 2 })
  }
  const isUp = step === 'up'
  if (rows[row].length > 1) {
    return moveTo(layout, id, { row: isUp ? row : row + 1 })
  }
  const to = isUp ? row - 1 : row + 1
  if (!rows[to]) {
    return layout
  }
  return moveTo(layout, id, hasRoom(rows[to], id) ? { row: to, at: rows[to].length } : { row: isUp ? to : to + 1 })
}
