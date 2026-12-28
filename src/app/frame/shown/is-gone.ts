import { listedAt } from '@app/contents'
import type { Stop } from '@app/places'
import type { TrackerSpace } from '@app/spaces'
import { changeTabAt } from '@records/activity'
import { codeTabAt } from '@records/codebase'
import { pullRequestTabAt } from '@records/pull-request'
import { trackerTabAt } from '@records/tracker'
import type { OpenCode } from '../state/use-open-code'
import type { OpenRecords } from '../state/use-open-records'

/**
 * Whether what a step leads to is gone. What is in a project is known while it is on screen, where it is deleted too.
 */
export const isGone = (
  { projectId, itemId }: Stop,
  records: OpenRecords,
  { codebases }: OpenCode,
  trackers: TrackerSpace
) => {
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
  if (trackerTabAt(itemId)) {
    return trackers.isGone(itemId)
  }
  const pull = pullRequestTabAt(itemId)
  const codebaseId = pull?.codebaseId ?? codeTabAt(itemId)?.codebaseId
  if (codebaseId) {
    const linked = codebases.data?.find(({ id }) => id === codebaseId)
    return codebases.data !== undefined && (!linked || (pull !== undefined && !linked.pullRequestsOf))
  }
  const { data } = projectId ? ofProject : own
  return data !== undefined && !data.some(({ id }) => id === itemId)
}
