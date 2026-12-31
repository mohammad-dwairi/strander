import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import type { Tour } from '@ipc/types/tour'
import { pathOf } from './stop'

/** The files that a pull request changes and no step of its tour is about. */
export const leftOut = ({ steps }: Tour, files: readonly FileOfPullRequest[]) => {
  const told = new Set(steps.flatMap(({ code }) => (code ? [pathOf(code.file)] : [])))
  return files.filter(({ path, pathBefore }) => !told.has(path) && !(pathBefore && told.has(pathBefore)))
}
