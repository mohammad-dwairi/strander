import { changesTabId, type CodeTab, codeTabAt, codeTabId } from '@records/codebase'
import { fileIdOf, folderTabAt } from '@records/linked-folder'
import { isGone, type OnScreen } from '../shown'
import type { FrameState } from '../state'
import type { Leaving } from './leaving'

/** What is done with the tabs of a side of the page, and from one side to the other. */
export const sideWaysOf = (state: FrameState, { sides, trackers, folders }: OnScreen, { keepSpot, leave }: Leaving) => {
  const { places, records, code, focus, writings, codeFiles } = state
  const { at } = places
  /** Closes tabs, on one side or on both, and goes along with what comes on screen by that. */
  const closeItems = (ids: readonly string[], side?: 0 | 1) => code.follow(places.closeItems(ids, side))
  /** Ends the text of a file, which is that of what was changed in it too, with the last of the two tabs. */
  const endFile = (tab: CodeTab, isOnOther: boolean, closing: readonly string[], side: 0 | 1) => {
    const file = codeTabId(tab)
    const other = tab.isChanges ? file : changesTabId(tab)
    const isOtherLeft = [0, 1].some(
      (each) => places.sides[each]?.tabs.includes(other) && !(each === side && closing.includes(other))
    )
    if (!isOnOther && !isOtherLeft) {
      codeFiles.end(file)
    }
  }
  /** Closes the tabs that the person is done with on a side. What is typed in them is saved. */
  const closeTabs = (ids: readonly string[], side: 0 | 1) => {
    keepSpot()
    for (const id of ids) {
      const isOnOther = places.sides[side === 0 ? 1 : 0]?.tabs.includes(id) ?? false
      // Only this one: another can be on screen, where the person goes on.
      const linked = folderTabAt(id)
      const file = codeTabAt(id)
      if (linked) {
        if (!isOnOther) {
          codeFiles.end(fileIdOf(linked))
        }
      } else if (file && !file.commit && !file.worktree) {
        endFile(file, isOnOther, ids, side)
      } else if (!file) {
        writings.end(id)
      }
    }
    closeItems(ids, side)
  }
  const { projectId } = places
  const lastClosed = places.lastClosed((itemId) => isGone({ projectId, itemId }, records, code, { trackers, folders }))
  return {
    closeItems,
    closeTabs,
    closeItem: (id: string, side: 0 | 1 = at) => closeTabs([id], side),
    /** Opens the tab again that was closed last. Nothing where none was. */
    reopenTab:
      lastClosed === undefined
        ? undefined
        : (side: 0 | 1 = at) => {
            leave()
            places.openItem(lastClosed, projectId, side)
            code.follow(lastClosed)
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
