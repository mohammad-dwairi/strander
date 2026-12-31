import type { FC } from 'react'

import { useWorkspacesToMoveTo } from '@records/folder'
import { PlaceFinder, type PlaceFinderProps } from './place-finder'
import { placesIn } from './places-in'

export type MoveToProps = Omit<PlaceFinderProps, 'all' | 'isReading' | 'error'>

/** Finds where something goes by its name: a folder, a project or a workspace, however far it is. */
export const MoveTo: FC<MoveToProps> = (props) => {
  const { places, isReading, error } = useWorkspacesToMoveTo()
  // Here and not in the finder, which is drawn again at every key: there can be hundreds of projects.
  const all = places.map((one) => ({ workspace: one.workspace, rows: placesIn(one, props.what, props.from) }))
  return <PlaceFinder {...props} all={all} isReading={isReading} error={error} />
}
