import type { FC } from 'react'

import { GitKeys } from '@features/git'
import { useFrameModel } from '../model/frame-model'

/** What the keys do with Git in the codebase that is open, with the dialogs of it. */
export const KeysOfGit: FC = () => {
  const { state, isCovered } = useFrameModel()
  const { code, codeFiles, panels } = state
  const { place, git } = code
  const { left, showLeft } = panels
  if (!place || !git.data) {
    return null
  }
  return (
    <GitKeys
      key={place.id}
      codebase={place}
      files={codeFiles}
      isCovered={isCovered}
      onStart={() => {
        if (left !== 'code' && left !== 'commit') {
          showLeft('commit')
        }
      }}
    />
  )
}
