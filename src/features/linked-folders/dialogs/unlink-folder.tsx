import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { linkedName, useUnlinkFolder } from '@records/linked-folder'
import { errorWords } from '@records/words'

export interface UnlinkFolderProps {
  readonly place: LinkedFoldersOfProject
  readonly folder: LinkedFolder
  readonly onUnlinked: () => void
  readonly onClose: () => void
}

/** Asks before a linked folder is taken out of its project. */
export const UnlinkFolder: FC<UnlinkFolderProps> = ({ place, folder, onUnlinked, onClose }) => {
  const unlink = useUnlinkFolder()
  return (
    <Dialog
      title={`Unlink “${linkedName(folder)}”?`}
      action="Unlink folder"
      startsAtAction
      isPending={unlink.isPending}
      problem={unlink.error ? errorWords(unlink.error) : undefined}
      onSubmit={() => unlink.mutate({ ...place, id: folder.id }, { onSuccess: onUnlinked })}
      onClose={onClose}
    >
      <p>This project no longer shows it. The folder and its files stay as they are, and you can link it again.</p>
    </Dialog>
  )
}
