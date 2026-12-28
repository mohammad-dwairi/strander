import type { FC } from 'react'

import { IconButton } from '@components/controls'
import { BlameItem, FileMenu, FileState } from '@features/code'
import { isPlainFile } from '@records/codebase'
import { useFrameModel } from '../model/frame-model'
import type { PageSideProps } from './page-side'
import { usePageSide } from './use-page-side'

/** What can be done with the file of a codebase that a side of the page shows. */
export const FileActions: FC<PageSideProps> = ({ side }) => {
  const { state, ways } = useFrameModel()
  const { code, codeFiles, tasks } = state
  const { itemId, file } = usePageSide(side).shown
  if (!file || !itemId) {
    return null
  }
  const { path, isChanges } = file
  /** What was changed is known in the codebase that is open alone. */
  const isWatched = !file.commit && file.codebaseId === code.codebase?.id
  return (
    <>
      {!isChanges && !file.commit && <FileState id={itemId} files={codeFiles} />}
      {isWatched && isChanges && code.colours.get(path) !== 'removed' && (
        <IconButton icon="code" label="Open the file" onPress={() => ways.openFile(path)} />
      )}
      {isWatched && !isChanges && code.colours.has(path) && (
        <IconButton icon="diff" label="Show diff" onPress={() => ways.openChanges(path)} />
      )}
      {isPlainFile(file) && (
        <FileMenu onOpenIn={(app) => tasks.inApp.mutate({ id: itemId, app })}>
          {code.isInHead(file) && <BlameItem id={itemId} files={codeFiles} />}
        </FileMenu>
      )}
    </>
  )
}
