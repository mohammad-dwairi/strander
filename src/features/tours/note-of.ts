import type { TourCode } from '@ipc/types/tour-code'
import { folderOf, type FoundStop } from './stop'

/** What a reader has to know of a step whose code is not what it was written about, or nothing when it is. */
export const noteOf = ({ file }: TourCode, stop: FoundStop): string | undefined => {
  if (stop.state === 'gone') {
    return 'The file is gone.'
  }
  if (stop.state === 'unlinked') {
    return `${folderOf(file)} is not linked to this project.`
  }
  if (stop.state === 'off') {
    return 'Pull requests are not turned on for a codebase of this project that leads to this repository.'
  }
  if (stop.state !== 'there' || !stop.found) {
    return undefined
  }
  const { now, isChanged, isKnown } = stop.found
  if (isChanged) {
    return now ? 'The code changed since this was written.' : 'These lines are gone since this was written.'
  }
  if (!now) {
    return 'The file ends before these lines.'
  }
  return isKnown
    ? undefined
    : 'The commit that this was written on is not in this repository, so the lines can be others by now.'
}
