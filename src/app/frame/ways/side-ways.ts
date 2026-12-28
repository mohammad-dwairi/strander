import { changesTabId, type CodeTab, codeTabAt, codeTabId } from '@records/codebase'
import type { OnScreen } from '../shown/use-on-screen'
import type { FrameState } from '../state/use-frame-state'
import type { Leaving } from './leaving'

/** What is done with the tabs of a side of the page, and from one side to the other. */
export const sideWaysOf = (state: FrameState, { sides }: OnScreen, { keepSpot, leave }: Leaving) => {
  const { places, records, code, focus, writings, codeFiles } = state
  const { at } = places
  /** Closes tabs, on one side or on both, and goes along with what comes on screen by that. */
  const closeItems = (ids: readonly string[], side?: 0 | 1) => code.follow(places.closeItems(ids, side))
  /** Ends the text of a file, which is that of what was changed in it too, with the last of the two tabs. */
  const endFile = (tab: CodeTab, isOnOther: boolean) => {
    const file = codeTabId(tab)
    const other = tab.isChanges ? file : changesTabId(tab)
    if (!isOnOther && !places.tabs.includes(other)) {
      codeFiles.end(file)
    }
  }
  return {
    closeItems,
    closeItem: (id: string, side: 0 | 1 = at) => {
      keepSpot()
      const isOnOther = places.sides[side === 0 ? 1 : 0]?.tabs.includes(id) ?? false
      // Only this one: another can be on screen, where the person goes on.
      const file = codeTabAt(id)
      if (file && !file.commit && !file.worktree) {
        endFile(file, isOnOther)
      } else if (!file) {
        writings.end(id)
      }
      closeItems([id], side)
    },
    /** Goes to a side, without a change in what the two show. */
    goToSide: (side: 0 | 1) => {
      if (!sides.isSplit || side === at) {
        return
      }
      keepSpot()
      places.goToSide(side)
      code.follow(places.sides[side]?.itemId)
    },
    /** Shows something on the other side of the page, which is there from then on. */
    openBeside: (id: string) => {
      leave()
      places.openBeside(id)
      code.follow(id)
      focus.focusSide()
    },
    moveAcross: (id: string, from: 0 | 1, beforeId?: string | null) => {
      leave()
      places.moveAcross(id, from, beforeId)
      code.follow(id)
      focus.focusSide()
    },
    /** Home is no tab, so a side in no project has to keep something. */
    canMoveAcross: sides.isSplit || records.project !== undefined || places.sides[0].tabs.length > 1,
    closeSide: (side: 0 | 1) => {
      leave()
      code.follow(places.closeSide(side))
      focus.focusSide()
    }
  }
}
