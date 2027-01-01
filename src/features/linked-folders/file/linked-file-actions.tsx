import type { FC } from 'react'

import { Button, MoreMenu } from '@components/controls'
import { FileMenu, FileState } from '@features/code'
import { nameOf, useCodeFiles } from '@records/codebase'
import { fileIdOf, isImage, useAppsOfLinkedFile } from '@records/linked-folder'
import type { LinkedFilePageProps } from './linked-file-page'
import { isNoText } from './no-text'
import { OpenItems } from './open-items'

export type LinkedFileActionsProps = Pick<LinkedFilePageProps, 'folder' | 'path' | 'files' | 'onOpen' | 'onOpenIn'>

/** What can be done with the file on screen, at the end of its tabs. */
export const LinkedFileActions: FC<LinkedFileActionsProps> = ({ folder, path, files, onOpen, onOpenIn }) => {
  const id = fileIdOf({ folderId: folder.id, path })
  const file = useCodeFiles(files).get(id)
  const isOfImage = isImage(nameOf(path))
  const { app, apps = [] } = useAppsOfLinkedFile({ folder, path }).data ?? {}
  if (!isOfImage && !isNoText(file)) {
    return (
      <>
        <FileState id={id} files={files} />
        <FileMenu onOpenIn={onOpenIn} />
      </>
    )
  }
  return (
    <>
      {isOfImage && app && (
        <Button kind="quiet" icon="open" onPress={() => onOpen(app.id)}>
          {`Open in ${app.name}`}
        </Button>
      )}
      {apps.length > 0 && (
        <MoreMenu>
          <OpenItems folder={folder} path={path} onOpen={onOpen} isBeside={isOfImage} />
        </MoreMenu>
      )}
    </>
  )
}
