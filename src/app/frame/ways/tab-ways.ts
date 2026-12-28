import type { Tab } from '@app/tabs'
import type { OnScreen } from '../shown/use-on-screen'
import type { FrameState } from '../state/use-frame-state'
import type { ItemWays } from './item-ways'

/** The tabs of the two sides, and the way from one to the next. */
export const tabWaysOf = (
  { places, records }: FrameState,
  { openId, tabOf }: OnScreen,
  ways: ItemWays,
  goHome: () => void
) => {
  const tabsOf = (side: 0 | 1): readonly Tab[] => places.sides[side]?.tabs.flatMap((id) => tabOf(id) ?? []) ?? []
  return {
    tabsOf,
    /** Goes to the tab beside the one on screen, around the ends. The home page is the first of the first side. */
    stepTab: (by: -1 | 1) => {
      const { at } = places
      const ids: (string | undefined)[] = tabsOf(at).map(({ id }) => id)
      if (at === 0) {
        ids.unshift(undefined)
      }
      const next = ids.at((ids.indexOf(openId) + by) % ids.length)
      if (next) {
        ways.openItem(next, records.project?.id, at)
      } else {
        goHome()
      }
    }
  }
}
