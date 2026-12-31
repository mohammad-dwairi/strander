import type { FileFinderProps } from '@features/search'
import type { TourStep } from '@ipc/types/tour-step'
import type { PullNow } from '../use-pull'

type Near = Pick<FileFinderProps, 'near' | 'isAll'>

/** The files that a step is most likely about: those that are open, and those of the other steps. */
export const nearFiles = (steps: readonly TourStep[], openFiles: readonly string[]): Near => {
  const ofSteps = new Set(steps.flatMap(({ code }) => code?.file ?? []))
  return {
    near: [
      { title: 'Open now', files: openFiles },
      { title: 'In this tour', files: [...ofSteps].filter((file) => !openFiles.includes(file)) }
    ]
  }
}

/** The files that a pull request changes, which are all that a tour of it is about. */
export const filesOfPull = ({ folder, read }: PullNow): Near => ({
  near: [{ title: 'Changed by the pull request', files: read?.files.map(({ path }) => `${folder}/${path}`) ?? [] }],
  isAll: true
})

/** The state of a whole file that a step on a pull request is about: a file that was deleted has only the one before. */
export const stateOf = (file: string, pull?: PullNow) => {
  const { read, folder } = pull ?? {}
  if (!read) {
    return { commit: null, side: null }
  }
  const isGone = read.files.some(({ path, kind }) => `${folder}/${path}` === file && kind === 'removed')
  return isGone ? ({ commit: read.base, side: 'before' } as const) : ({ commit: read.head, side: 'after' } as const)
}
