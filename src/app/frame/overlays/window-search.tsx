import { type FC, useState } from 'react'

import { SearchDialog } from '@features/search'
import { codebaseName, codeTabId } from '@records/codebase'
import { useFrameModel } from '../model'

/** The search, in the open project or on Home in the whole workspace. */
export const WindowSearch: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, workspaces, places, records, code, codeFiles, asks } = state
  const { here, project, list } = records
  const { codebase, place } = code
  const { searchFor, setSearchFor } = asks
  /** What the person typed there last. It is kept here, so that a key draws the search alone and not the whole window. */
  const [sought, setSought] = useState('')
  if (!searchFor) {
    return null
  }
  return (
    <SearchDialog
      place={here}
      placeName={project?.details.name ?? workspace.name}
      projectNames={project ? undefined : new Map(list.map(({ id, details }) => [id, details.name]))}
      otherWorkspaces={workspaces.filter(({ id }) => id !== workspace.id)}
      code={codebase && place && { codebase: place, name: codebaseName(codebase) }}
      kind={searchFor}
      onKind={setSearchFor}
      sought={sought}
      onSought={setSought}
      onOpenFile={(path, spot) => {
        if (!place) {
          return
        }
        setSearchFor(undefined)
        ways.openFile(path)
        const line = ways.lineHere()
        // Within the file on screen it is another place too.
        if (spot && spot.line !== line && places.itemId === codeTabId({ codebaseId: place.id, path })) {
          places.keepLine(line)
          places.goToLine()
        }
        void codeFiles.goTo(place, path, spot)
      }}
      onOpenRecord={ways.openFound}
      onOpenWorkspace={ways.goToWorkspace}
      onClose={() => setSearchFor(undefined)}
    />
  )
}
