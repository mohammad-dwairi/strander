import { listedAt } from '@app/contents'
import type { Places } from '@app/places'
import type { LinkedFolderSpace, PullRequestSpace, QuestionSpace, TrackerSpace } from '@app/spaces'
import { changeTabAt } from '@records/activity'
import type { OpenCode, OpenRecords } from '../state'

export interface SidesOptions {
  readonly places: Places
  readonly records: OpenRecords
  readonly code: OpenCode
  readonly trackers: TrackerSpace
  readonly questions: QuestionSpace
  readonly pulls: PullRequestSpace
  readonly folders: LinkedFolderSpace
}

/** What is known of a side of the page, by the id of its tab on screen. Without one it has the home page. */
const sideOf = ({ records, code, trackers, questions, pulls, folders }: SidesOptions, itemId?: string) => {
  const { itemList, project, here } = records
  const { workspaceId } = here
  const item = itemList.find(({ id }) => id === itemId)
  const listed = listedAt(itemId)
  const file = code.fileAt(itemId)
  const tracker = trackers.viewOf(itemId)
  const question = questions.viewOf(itemId)
  const pull = pulls.viewOf(itemId)
  const linked = folders.viewOf(itemId)
  const isKnown =
    item !== undefined ||
    listed !== undefined ||
    file !== undefined ||
    [tracker, question, pull, linked].some(({ isOpen }) => isOpen)
  return {
    itemId,
    item,
    listed,
    file,
    filePlace: project && file && { workspaceId, projectId: project.id, id: file.codebaseId },
    tracker,
    question,
    pull,
    /** The file of a linked folder. */
    linked,
    isKnown,
    isHome: !isKnown && changeTabAt(itemId) === undefined,
    place: item && { workspaceId, projectId: project?.id ?? null, id: item.id },
    hasDetails: (item && item.kind !== 'scratch') || tracker.details !== undefined
  }
}

export type PageSide = ReturnType<typeof sideOf>

export type Sides = ReturnType<typeof sidesOf>

/** What the page shows, on its one side or on both. */
export const sidesOf = (options: SidesOptions) => {
  const { places, records } = options
  /** The side in use, which the panels, the bars and the keys go along with. */
  const used = sideOf(options, places.itemId)
  /** Home itself, and not the home page of a project. */
  const isOwnHome = !records.project && used.isHome
  const isSplit = !isOwnHome && places.sides[1] !== undefined
  const otherSide: 0 | 1 = places.at === 0 ? 1 : 0
  /** The two sides, the one in use first, so that a panel stays when the person only goes to the other one. */
  const both = [used, ...(isSplit ? [sideOf(options, places.sides[otherSide]?.itemId)] : [])]
  const documentSide = both.find(({ item }) => item?.kind === 'document')
  return {
    used,
    isOwnHome,
    isSplit,
    /** The one that is not in use, once there are two. */
    otherSide,
    both,
    /** The first that has something to say of its record in the panel at the right. */
    detailed: both.find(({ hasDetails }) => hasDetails),
    /** The document that the panel with the comments and the versions is about. */
    document: documentSide?.item &&
      documentSide.place && {
        place: documentSide.place,
        hasNewVersion: documentSide.item.hasNewVersion,
        hasNewAnswer: documentSide.item.hasNewAnswer
      },
    /** The ticket that is open beside a board. */
    beside: both.find(({ tracker }) => tracker.beside)?.tracker.beside
  }
}
