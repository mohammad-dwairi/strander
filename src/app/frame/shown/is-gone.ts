import { listedAt } from '@app/contents'
import type { Stop } from '@app/places'
import type { LinkedFolderSpace, QuestionSpace, TrackerSpace } from '@app/spaces'
import { changeTabAt } from '@records/activity'
import { codeTabAt } from '@records/codebase'
import { folderTabAt } from '@records/linked-folder'
import { codebaseOfPullTab } from '@records/pull-request'
import { ALL_QUESTIONS, questionTabAt } from '@records/question'
import { trackerTabAt } from '@records/tracker'
import type { OpenCode, OpenRecords } from '../state'

/** Whether the codebase of a tab is not linked any more, or that of a pull request does not show these any more. */
const isCodebaseGone = ({ codebases }: OpenCode, codebaseId: string, isOfPull: boolean) => {
  const linked = codebases.data?.find(({ id }) => id === codebaseId)
  return codebases.data !== undefined && (!linked || (isOfPull && !linked.pullRequestsOf))
}

/** The parts of the window that know of their own tabs whether they are gone. */
export interface Spaces {
  readonly trackers: TrackerSpace
  readonly questions: QuestionSpace
  readonly folders: LinkedFolderSpace
}

/** Whether what a tab shows is gone, of the project that is on screen or of the workspace itself. */
const isTabGone = (
  itemId: string,
  { data }: OpenRecords['own'],
  code: OpenCode,
  { trackers, questions, folders }: Spaces
) => {
  if (trackerTabAt(itemId)) {
    return trackers.isGone(itemId)
  }
  if (questionTabAt(itemId)) {
    return questions.isGone(itemId)
  }
  if (folderTabAt(itemId)) {
    return folders.isGone(itemId)
  }
  const ofPull = codebaseOfPullTab(itemId)
  const codebaseId = ofPull ?? codeTabAt(itemId)?.codebaseId
  if (codebaseId) {
    return isCodebaseGone(code, codebaseId, ofPull !== undefined)
  }
  return data !== undefined && !data.some(({ id }) => id === itemId)
}

/**
 * Whether what a step leads to is gone. What is in a project is known while it is on screen, where it is deleted too.
 */
export const isGone = ({ projectId, itemId }: Stop, records: OpenRecords, code: OpenCode, spaces: Spaces) => {
  const { projects, list, project, ofProject, own } = records
  if (projectId && projects.data && !list.some(({ id }) => id === projectId)) {
    return true
  }
  if (!itemId || listedAt(itemId) || itemId === ALL_QUESTIONS || changeTabAt(itemId) !== undefined) {
    return false
  }
  if (projectId && projectId !== project?.id) {
    return false
  }
  return isTabGone(itemId, projectId ? ofProject : own, code, spaces)
}
