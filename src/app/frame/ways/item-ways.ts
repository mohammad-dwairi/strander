import { type AllWhat, listId } from '@app/contents'
import type { FoundRecord } from '@ipc/types/found-record'
import type { Pin } from '@ipc/types/pin'
import type { RecentItem } from '@ipc/types/recent-item'
import { trackerTabId } from '@records/tracker'
import type { OnScreen } from '../shown'
import type { Elsewhere, FrameState } from '../state'
import type { Leaving } from './leaving'

/** The ways to whatever has a tab, in the open project and in any other. */
export const itemWaysOf = (state: FrameState, { openId, sides }: OnScreen, { leave }: Leaving) => {
  const { places, records, code, asks, focus } = state
  const { project, list, visit } = records
  const isTour = (id: string) => records.itemList.some((item) => item.id === id && item.kind === 'tour')
  /** Shows an item, or the page with all of a kind, on a side of the page or where `usePlaces` finds best. */
  const show = (id: string, projectId?: string, side?: 0 | 1) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === openId && (side ?? places.at) === places.at) {
      return
    }
    leave()
    places.openItem(id, projectId, side)
    code.follow(id)
  }
  /** Goes to an item or such a page. */
  const openItem = (id: string, projectId?: string, side?: 0 | 1) => {
    show(id, projectId, side)
    if (projectId !== project?.id || !isTour(id)) {
      return
    }
    // One that has no tab yet is there to be read now. Its tab leads back to where that was left, and the keys go to it.
    if (places.tabs.includes(id)) {
      focus.focusSide()
    } else {
      asks.setPresented({ id })
    }
  }
  /** Goes to what is in any project of the workspace, there, or to the home page of that. */
  const goElsewhere = ({ id, projectId }: Elsewhere) => {
    asks.setAsked(undefined)
    asks.endPresenting()
    if (projectId) {
      visit(projectId)
    }
    if (id) {
      return openItem(id, projectId)
    }
    leave()
    places.goHomeOf(projectId)
  }
  /**
   * The same for what was pressed, which does not say where it leads: it asks before that is another project. Home is the
   * page of all projects, so nobody is asked there.
   */
  const openElsewhere = (id?: string, projectId?: string) => {
    const isOther = projectId !== undefined && projectId !== project?.id
    if (isOther && !sides.isOwnHome && list.some(({ id }) => id === projectId)) {
      asks.setAsked({ id, projectId })
    } else {
      goElsewhere({ id, projectId })
    }
  }
  /** Goes to an item of what is open. */
  const openHere = (id: string) => openItem(id, project?.id)
  return {
    openItem,
    openHere,
    goElsewhere,
    openElsewhere,
    openRecent: ({ projectId, item }: RecentItem) => openElsewhere(item.id, projectId ?? undefined),
    openPin: ({ id, projectId, kind }: Pin) =>
      openElsewhere(kind === 'tracker' ? trackerTabId({ trackerId: id }) : id, projectId ?? undefined),
    openFound: ({ id, projectId, what }: FoundRecord) => {
      asks.setSearchFor(undefined)
      const at = projectId ?? undefined
      if (what.type === 'project') {
        return openElsewhere(undefined, id)
      }
      if (what.type === 'item') {
        return openElsewhere(id, at)
      }
      const tracker = what.type === 'ticket' ? { trackerId: what.trackerId, ticketId: id } : { trackerId: id }
      openElsewhere(trackerTabId(tracker), at)
    },
    showAll: (what: AllWhat) => openItem(listId(what), what === 'project' ? undefined : project?.id),
    /** Shows a document over the whole screen, a page of a canvas, or a tour over the window. */
    present: (id: string, pageId?: string) => {
      show(id, project?.id)
      asks.setPresented({ id, pageId })
    },
    /** Goes on where the presentation was. */
    endPresenting: () => {
      asks.endPresenting()
      focus.focusSide()
    }
  }
}

export type ItemWays = ReturnType<typeof itemWaysOf>
