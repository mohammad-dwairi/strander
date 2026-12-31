import type { FC } from 'react'

import { DeleteCode, RenameCode } from '@features/code'
import { useFrameModel } from '../model'

/** The dialogs in which files and folders of a codebase get another name or go to the Trash. */
export const ChangedCodeDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { place } = state.code
  const { codeFiles, codeAsks } = state
  const { renamed, setRenamed, deleted, setDeleted } = codeAsks
  if (!place) {
    return null
  }
  return (
    <>
      {renamed && (
        <RenameCode
          {...renamed}
          place={place}
          files={codeFiles}
          onRenamed={(path) => {
            ways.moveCode(place.id, renamed.path, path)
            setRenamed(undefined)
          }}
          onClose={() => setRenamed(undefined)}
        />
      )}
      {deleted && (
        <DeleteCode
          targets={deleted.map((target) => ({ ...target, codebase: place }))}
          files={codeFiles}
          onDeleted={(gone) =>
            ways.forgetCode(
              place.id,
              gone.map(({ path }) => path)
            )
          }
          onClose={() => setDeleted(undefined)}
        />
      )}
    </>
  )
}
