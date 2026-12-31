import type { OneProject } from '@ipc/types/one-project'
import type { TourCode } from '@ipc/types/tour-code'
import type { FoundStop } from './stop'
import { useCodeStops } from './use-code-stops'
import type { PullNow } from './use-pull'
import { usePullStops } from './use-pull-stops'

const NOWHERE: readonly TourCode[] = []

/** What the stops of a tour are found in: its project, and the pull request that it leads through. */
export interface TourPlace {
  readonly project: OneProject
  readonly pull?: PullNow
}

/** Finds the files of some stops, and their lines wherever they went in them. `stops` has to stay the same one. */
export const useStops = (stops: readonly TourCode[], { project, pull }: TourPlace): readonly FoundStop[] => {
  const ofCode = useCodeStops(pull ? NOWHERE : stops, project)
  const ofPull = usePullStops(pull ? stops : NOWHERE, pull)
  return pull ? ofPull : ofCode
}
