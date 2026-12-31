import type { FC } from 'react'
import { flushSync } from 'react-dom'

import { afterFocusReturns } from '@components/controls'
import { NewCode } from '@features/code'
import { codebaseName, foldersTo } from '@records/codebase'
import { useFrameModel } from '../model'

/** Asks for the name of a new file or folder in the codebase that is open, and goes there. */
export const NewCodeDialog: FC = () => {
  const { state, ways } = useFrameModel()
  const { code, codeAsks, codeFiles } = state
  const { codebase, place } = code
  const { newCode, setNewCode, setNewEntry, changeFolders } = codeAsks
  if (!newCode || !codebase || !place) {
    return null
  }
  return (
    <NewCode
      {...newCode}
      place={place}
      of={codebaseName(codebase)}
      onCreated={(path) => {
        flushSync(() => setNewCode(undefined))
        if (newCode.isFolder) {
          const way = foldersTo(`${path}/`)
          changeFolders(codebase.id, (open) => new Set([...open, ...way]))
          return setNewEntry({ path })
        }
        ways.openFile(path)
        afterFocusReturns(() => void codeFiles.goTo(place, path))
      }}
      onClose={() => setNewCode(undefined)}
    />
  )
}
