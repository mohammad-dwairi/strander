import { moved } from '@components/controls'

/** One side of the page, with a row of tabs of its own. */
export interface Side {
  /** The ids of what has a tab, in their order: an item, a file, a tracker, a ticket or a page with all of a kind. */
  readonly tabs: readonly string[]
  /** The one of them on screen, or nothing for the home page, which only the first side can have. */
  readonly itemId?: string
}

/** What a project, or the workspace itself, has open: on one side, or on two beside each other. */
export interface Place {
  readonly sides: readonly [Side, Side?]
  /** Which of them is in use: the one that the person was in last. */
  readonly at: 0 | 1
  /** Whether Home covers both. It is a page of its own, so what is open under it stays as it was. */
  readonly isHome?: boolean
  /** The ids of the tabs in the order that the person used them, the last one first. One that is missing was not used yet. */
  readonly used?: readonly string[]
}

/** The texts of a list that was read, and none when it is no list. */
export const textsIn = (list: unknown): readonly string[] =>
  Array.isArray(list) ? list.filter((text) => typeof text === 'string') : []

const sideFrom = (read: unknown): Side | undefined => {
  if (typeof read !== 'object' || read === null) {
    return undefined
  }
  const { tabs: list, itemId } = read as Partial<Record<keyof Side, unknown>>
  const tabs = textsIn(list)
  return { tabs, itemId: tabs.find((id) => id === itemId) }
}

/** What a launch before this one kept, or nothing when it is no place. */
export const placeFrom = (read: unknown): Place | undefined => {
  if (typeof read !== 'object' || read === null) {
    return undefined
  }
  const { sides, at, isHome, used } = read as Partial<Record<keyof Place, unknown>>
  if (!Array.isArray(sides)) {
    return undefined
  }
  const [first, second] = sides.map(sideFrom)
  if (!first) {
    return undefined
  }
  // The second side has no home page.
  const hasSecond = second?.itemId !== undefined
  return {
    sides: hasSecond ? [first, second] : [first],
    at: hasSecond && at === 1 ? 1 : 0,
    isHome: isHome === true,
    used: textsIn(used)
  }
}

export const nowhere: Place = { sides: [{ tabs: [] }], at: 0 }

const inUse = ({ sides, at }: Place) => sides[at]!

const isSplit = ({ sides }: Place) => sides[1] !== undefined

const has = (side: Side | undefined, id: string) => side?.tabs.includes(id) ?? false

/** What is on screen in the side in use, or nothing for a home page. */
export const itemIn = (place: Place) => (place.isHome ? undefined : inUse(place).itemId)

/** All that has a tab, once each. */
export const tabsIn = ({ sides: [first, second] }: Place) => [...new Set([...first.tabs, ...(second?.tabs ?? [])])]

/** Puts a side in the place of one of the two. */
const withSide = (place: Place, at: 0 | 1, side: Side): Place => {
  const [first, second] = place.sides
  return { ...place, sides: at === 0 ? [side, second] : [first, side] }
}

/** The tab that takes the place of a closed one: the next one, or else the one before it. */
export const neighbour = (tabs: readonly string[], left: readonly string[], closed: string): string | undefined =>
  left[Math.min(tabs.indexOf(closed), left.length - 1)]

/** A side without some tabs. When the one on screen goes, its neighbour takes its place, or the home page. */
const sideWithout = (side: Side, ids: readonly string[]): Side => {
  const { tabs, itemId } = side
  if (!tabs.some((id) => ids.includes(id))) {
    return side
  }
  const left = tabs.filter((id) => !ids.includes(id))
  const isGone = itemId !== undefined && ids.includes(itemId)
  return {
    tabs: left,
    itemId: isGone ? neighbour(tabs, left, itemId) : itemId
  }
}

/** The side that something is shown on: where it is in sight, or else where it has a tab, and first the one in use. */
export const sideFor = ({ sides, at }: Place, id: string): 0 | 1 => {
  const other = at === 0 ? 1 : 0
  if (sides[at]!.itemId === id) {
    return at
  }
  if (sides[other]?.itemId === id) {
    return other
  }
  return !has(sides[at], id) && has(sides[other], id) ? other : at
}

/** Goes to one of the two sides. */
export const goneToSide = (place: Place, at: 0 | 1): Place =>
  place.sides[at] && place.at !== at ? { ...place, at } : place

/** Shows something, in a tab at the end when it has none yet, and on a side that is asked for or the one that has it. */
export const opened = (place: Place, id: string, at: 0 | 1 = sideFor(place, id)): Place => {
  const { tabs } = place.sides[at] ?? { tabs: [] }
  return {
    ...withSide(place, at, {
      tabs: tabs.includes(id) ? tabs : [...tabs, id],
      itemId: id
    }),
    at,
    isHome: false
  }
}

/** Shows something on the other side, which is there from then on. */
export const openedBeside = (place: Place, id: string): Place =>
  opened(place, id, isSplit(place) && place.at === 1 ? 0 : 1)

/** Closes the sides that lost their last tab while it was on screen. */
const tidy = (place: Place, before: Place): Place => {
  const isLeft = (at: 0 | 1) => {
    const side = place.sides[at]
    return side !== undefined && (side.tabs.length > 0 || (at === 0 && before.sides[0].itemId === undefined))
  }
  const [first, second] = place.sides
  if (!second) {
    return place
  }
  if (!isLeft(1)) {
    return { ...place, sides: [first], at: 0 }
  }
  if (!isLeft(0)) {
    return { ...place, sides: [second], at: 0 }
  }
  return place
}

/** Closes tabs, on one side or wherever they are. A side without any is closed too. */
export const closed = (place: Place, ids: readonly string[], at?: 0 | 1): Place => {
  let next = place
  for (const each of [0, 1] as const) {
    const side = place.sides[each]
    if (side && (at === undefined || at === each)) {
      next = withSide(next, each, sideWithout(side, ids))
    }
  }
  return tidy(next, place)
}

/**
 * Moves a tab to the other side, before another one there, or at the end when that is null. The other side is there from
 * then on. The first side has the home page left when it had nothing else.
 */
export const movedAcross = (place: Place, id: string, from: 0 | 1, beforeId: string | null = null): Place => {
  const to = from === 0 ? 1 : 0
  const side = place.sides[from]
  if (!side || !has(side, id)) {
    return place
  }
  const wasSplit = isSplit(place)
  const left = withSide(place, from, sideWithout(side, [id]))
  const there = opened(left, id, to)
  const target = there.sides[to]!
  const next = withSide(there, to, {
    ...target,
    tabs: moved(target.tabs, id, beforeId)
  })
  return wasSplit ? tidy(next, place) : next
}

/** Changes the order of the tabs of one side. */
export const movedWithin = (place: Place, id: string, at: 0 | 1, beforeId: string | null): Place => {
  const side = place.sides[at]
  return side ? withSide(place, at, { ...side, tabs: moved(side.tabs, id, beforeId) }) : place
}

/** Gives tabs other ids. All of them stay where they are, and the same is on screen. */
export const renamed = (place: Place, nameOf: (id: string) => string): Place => {
  const inSide = ({ tabs, itemId }: Side): Side => ({
    tabs: [...new Set(tabs.map(nameOf))],
    itemId: itemId && nameOf(itemId)
  })
  const [first, second] = place.sides
  return {
    ...place,
    sides: second ? [inSide(first), inSide(second)] : [inSide(first)],
    used: place.used?.map(nameOf)
  }
}

/** Shows something in the tab of something else, on the side in use alone. */
export const replaced = (place: Place, id: string, next: string): Place => {
  const side = place.sides[place.at]
  if (!side) {
    return place
  }
  const tabs = [...new Set(side.tabs.map((one) => (one === id ? next : one)))]
  return withSide(place, place.at, { ...side, tabs, itemId: side.itemId === id ? next : side.itemId })
}

/** Closes one of two sides. Its tabs go to the other one, where the same stays on screen. */
export const joined = (place: Place, gone: 0 | 1): Place => {
  const stays = place.sides[gone === 0 ? 1 : 0]
  if (!isSplit(place) || !stays) {
    return place
  }
  return {
    ...place,
    sides: [{ ...stays, tabs: tabsIn(place) }],
    at: 0
  }
}
