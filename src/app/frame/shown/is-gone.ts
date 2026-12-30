import { listedAt } from '@app/contents'
import type { Stop } from '@app/places'
import type { TrackerSpace } from '@app/spaces'
import { changeTabAt } from '@records/activity'
import { codeTabAt } from '@records/codebase'
import { newPullRequestTabAt, pullRequestTabAt } from '@records/pull-request'
import { trackerTabAt } from '@records/tracker'
import type { OpenCode, OpenRecords } from '../state'

/** Whether the codebase of a tab is not linked any more, or that of a pull request does not show these any more. */
const isCodebaseGone = ({ codebases }: OpenCode, codebaseId: string, isOfPull: boolean) => {
  const linked = codebases.data?.find(({ id }) => id === codebaseId)
  return codebases.data !== undefined && (!linked || (isOfPull && !linked.pullRequestsOf))
}

/** Whether what a tab shows is gone, of the project that is on screen or of the workspace itself. */
const isTabGone = (itemId: string, { data }: OpenRecords['own'], code: OpenCode, trackers: TrackerSpace) => {
  if (trackerTabAt(itemId)) {
    return trackers.isGone(itemId)
  }
  const ofPull = pullRequestTabAt(itemId)?.codebaseId ?? newPullRequestTabAt(itemId)
  const codebaseId = ofPull ?? codeTabAt(itemId)?.codebaseId
  if (codebaseId) {
    return isCodebaseGone(code, codebaseId, ofPull !== undefined)
  }
  return data !== undefined && !data.some(({ id }) => id === itemId)
}

/**
 * Whether what a step leads to is gone. What is in a project is known while it is on screen, where it is deleted too.
 */
export const isGone = ({ projectId, itemId }: Stop, records: OpenRecords, code: OpenCode, trackers: TrackerSpace) => {
  const { projects, list, project, ofProject, own } = records
  if (projectId && projects.data && !list.some(({ id }) => id === projectId)) {
    return true
  }
  if (!itemId || listedAt(itemId) || changeTabAt(itemId) !== undefined) {
    return false
  }
  if (projectId && projectId !== project?.id) {
    return false
  }
  return isTabGone(itemId, projectId ? ofProject : own, code, trackers)
}
