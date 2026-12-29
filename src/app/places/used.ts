import { itemIn, type Place, type Side, tabsIn } from './sides'

/** How many tabs a side of the page keeps open. */
export const MOST_TABS = 20

/** Notes what came on screen by a change of a place, and forgets what has no tab any more. */
export const withUse = (place: Place, before: Place): Place => {
  const tabs = new Set(tabsIn(place))
  const now = [itemIn(place), itemIn(before)].filter((id) => id !== undefined)
  return { ...place, used: [...new Set([...now, ...(place.used ?? [])])].filter((id) => tabs.has(id)) }
}

/** The tabs of a side, the one used last first. Of those that nobody used yet, the newest one is at the right. */
export const byUse = ({ used = [] }: Place, { tabs }: Side): readonly string[] => [
  ...used.filter((id) => tabs.includes(id)),
  ...tabs.filter((id) => !used.includes(id)).reverse()
]

/**
 * The tabs that a side has too many of: those that the person used the longest ago. What is on screen stays, and so does
 * whatever is held, also when more tabs than the most are left by that.
 */
export const tooMany = (place: Place, side: Side, isHeld: (id: string) => boolean): readonly string[] => {
  const over = side.tabs.length - MOST_TABS
  return over <= 0
    ? []
    : [...byUse(place, side)]
        .reverse()
        .filter((id) => id !== side.itemId && !isHeld(id))
        .slice(0, over)
}
