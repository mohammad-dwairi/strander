import type { FC } from 'react'

import { LinkCodebase, UnlinkCodebase } from '@features/code'
import { codeTabAt } from '@records/codebase'
import { useFrameModel } from '../model/frame-model'

/** The dialogs in which a codebase is linked to the open project, and unlinked. */
export const CodebaseDialogs: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, places, records, code, codeAsks, codeFiles, asks } = state
  const { project } = records
  const unlinked = code.codebases.data?.find(({ id }) => id === codeAsks.unlinkedId)
  if (!project) {
    return null
  }
  const place = { workspaceId: workspace.id, projectId: project.id }
  return (
    <>
      {asks.dialog === 'link-codebase' && (
        <LinkCodebase
          place={place}
          onLinked={({ id }) => {
            code.open(id)
            asks.close()
          }}
          onClose={asks.close}
        />
      )}
      {unlinked && (
        <UnlinkCodebase
          place={place}
          codebase={unlinked}
          onUnlinked={() => {
            codeFiles.drop(unlinked.id)
            onScreen.pulls.closeOf(unlinked.id)
            ways.closeItems(places.tabs.filter((id) => codeTabAt(id)?.codebaseId === unlinked.id))
            codeAsks.setUnlinkedId(undefined)
          }}
          onClose={() => codeAsks.setUnlinkedId(undefined)}
        />
      )}
    </>
  )
}
