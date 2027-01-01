import type { Listed } from '@app/contents'
import type { Stop } from '@app/places'
import {
  type TrackerSpace,
  useAgentSpace,
  useLinkedFolderSpace,
  usePullRequestSpace,
  useQuestionSpace,
  useTrackerSpace,
  useVersionSpace
} from '@app/spaces'
import type { OpenNow } from '@ipc/types/open-now'
import { useChosenLines } from '@records/codebase'
import { createdKinds } from '@records/item'
import type { FrameState } from '../state'
import { isGone } from './is-gone'
import { type PageSide, sidesOf } from './sides-of'
import { tabOf } from './tab-of'

/** What the trackers, the pull requests and the apps ask of the window. */
export interface OnScreenOptions {
  readonly onOpen: (id: string) => void
  /** Shows an item of the project over the window. */
  readonly onPresent: (id: string) => void
  readonly onOpenElsewhere: (id?: string, projectId?: string) => void
  readonly onClose: (ids: readonly string[]) => void
  /** Closes the tabs of what went to the Trash, so that no step leads to them either. */
  readonly onGone: (isGone: (id?: string) => boolean) => void
}

/** What AI apps are told is on screen. */
const toldOf = (
  { item, tracker, file, pull }: PageSide,
  codebaseId: string | undefined,
  lines: ReturnType<typeof useChosenLines>
): Pick<OpenNow, 'recordId' | 'codebaseId' | 'file' | 'pullRequest'> => ({
  recordId: item?.id ?? tracker.recordId ?? null,
  codebaseId: codebaseId ?? null,
  file:
    file && !file.commit && file.codebaseId === codebaseId
      ? { path: file.path, lines: lines ? [lines[0], lines[1]] : null }
      : null,
  pullRequest: pull.open ?? null
})

/** What nobody can create while the list it goes into cannot be read: the core would refuse it too. */
const blockedBy = ({ items, ofPersonal, projects }: FrameState['records']): readonly Listed[] => [
  ...(items.data ? [] : createdKinds(true)),
  ...(ofPersonal.data ? [] : (['scratch'] as const)),
  ...(projects.data ? [] : (['project'] as const))
]

export type OnScreen = ReturnType<typeof useOnScreen>

/** What the page shows by now, on each of its sides, and what the parts of the window have to say of it. */
export const useOnScreen = (
  state: FrameState,
  { onOpen, onPresent, onOpenElsewhere, onClose, onGone }: OnScreenOptions
) => {
  const {
    workspace,
    places,
    records,
    code,
    panels,
    tasks,
    now,
    codeFiles,
    writings,
    ticketWritings,
    questionDrafts,
    terminals,
    asks
  } = state
  const { projects, project, itemList } = records
  const { codebases, codebase, git } = code
  const shownIds = places.sides.flatMap((side) => side?.itemId ?? [])
  const questions = useQuestionSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    shownIds,
    openId: places.itemId,
    now,
    drafts: questionDrafts,
    isShown: panels.atRight({}) === 'questions',
    onShow: panels.showQuestions,
    onOpen,
    onOpenWindow: (tabId) => tasks.openWindow({ tabId }),
    onClose,
    onNewTicket: (trackerId, description) => trackers.newTicketIn(trackerId, description)
  })
  const trackers: TrackerSpace = useTrackerSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    tabs: places.tabs,
    shownIds,
    openId: places.itemId,
    items: itemList,
    codebases: codebases.data,
    writings: ticketWritings,
    now,
    pinsOf: tasks.pinning.menuOf,
    questionsOf: questions.ofTicket,
    onOpen,
    onOpenWindow: (tabId) => tasks.openWindow({ tabId }),
    onClose
  })
  const pulls = usePullRequestSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    codebases: codebases.data,
    codebase: git.data ? codebase : undefined,
    state: git.data,
    files: codeFiles,
    now,
    tabs: places.tabs,
    openId: places.itemId,
    onOpen,
    onClose,
    onTurn: (from, to) => places.renameItems((id) => (id === from ? to : id)),
    onTerminal: () => terminals.show(),
    onTour: onPresent,
    linkedTo: trackers.linkedToPull
  })
  const folders = useLinkedFolderSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    files: codeFiles,
    tabs: places.tabs,
    openId: places.itemId,
    onOpen,
    onClose,
    onGone,
    onMoved: places.renameItems,
    onInstead: places.showInstead,
    onShow: () => panels.showLeft('linked folders'),
    onCodebase: (id) => {
      code.open(id)
      panels.showLeft('code')
    },
    onOpenIn: (id, app) => tasks.inApp.mutate({ id, app })
  })
  // A step leads to nothing that is gone.
  const isStopGone = (stop: Stop) => isGone(stop, records, code, { trackers, questions, folders })
  places.forget(isStopGone)
  const sides = sidesOf({ places, records, code, trackers, questions, pulls, folders })
  const { used, isOwnHome, detailed, document } = sides
  const atRight = panels.atRight({ isOfHome: isOwnHome, hasVersions: document !== undefined })
  const versions = useVersionSpace({
    document,
    tabs: places.tabs,
    now,
    writings,
    isShown: atRight === 'versions',
    onShow: panels.showVersions
  })
  const lines = useChosenLines(codeFiles, used.file && places.itemId)
  const agents = useAgentSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    projects: projects.data,
    now,
    open: toldOf(used, codebase?.id, lines),
    tabId: places.itemId,
    day: isOwnHome ? panels.activityDay : undefined,
    onAllDays: () => panels.showDay(undefined),
    isShown: atRight === 'activity',
    onShow: (isShown) => panels.showActivity(isOwnHome, isShown),
    areAppsShown: atRight === 'apps',
    onShowApps: panels.showApps,
    terminals,
    onAccess: () => asks.setDialog('ai-access'),
    onOpen: onOpenElsewhere
  })
  return {
    trackers,
    questions,
    pulls,
    folders,
    versions,
    agents,
    sides,
    /** The id of the tab on screen, once it is known what it shows. */
    openId: used.isKnown || agents.viewOf(places.itemId).isOpen ? places.itemId : undefined,
    /** Whether what a tab of what is on screen shows is gone. */
    isGone: (itemId: string) => isStopGone({ projectId: places.projectId, itemId }),
    /** The tab with that id, as far as it is known by now. */
    tabOf: (id: string) => tabOf(id, { tabs: places.tabs, records, code, trackers, questions, pulls, folders, agents }),
    areDetailsShown: detailed !== undefined && atRight === 'details',
    areInstructionsShown: atRight === 'instructions',
    /** What nobody can create now. */
    blocked: blockedBy(records)
  }
}
