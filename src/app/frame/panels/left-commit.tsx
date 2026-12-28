import type { FC } from 'react'

import { CommitPanel } from '@features/git'
import { emptyDraft } from '@records/git'
import { useFrameModel } from '../model/frame-model'

/** What was changed in the codebase that is open, and the commit that is made of it. */
export const LeftCommit: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { code, codeAsks, codeFiles, panels } = state
  const { place, git } = code
  const { file } = onScreen.sides.used
  return (
    place &&
    git.data && (
      <CommitPanel
        key={place.id}
        codebase={place}
        state={git.data}
        files={codeFiles}
        draft={codeAsks.drafts[place.id] ?? emptyDraft}
        onDraft={(draft) => codeAsks.setDraft(place.id, draft)}
        openPath={file?.isChanges && file.codebaseId === place.id ? file.path : undefined}
        onOpen={ways.openChanges}
        pulls={onScreen.pulls.offer}
        onHide={() => panels.showLeft()}
      />
    )
  )
}
