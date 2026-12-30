import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Dialog } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { errorWords } from '@records/words'
import { useCreateWorkspace } from '@records/workspace'
import { Name } from './name'
import styles from './new-workspace.module.css'
import { WindowPicture } from './window-picture'

export interface NewWorkspaceProps {
  readonly onCreated: (workspace: Workspace) => void
  readonly onClose: () => void
}

/** Asks for another workspace, beside Home. */
export const NewWorkspace: FC<NewWorkspaceProps> = ({ onCreated, onClose }) => {
  const [id] = useState(() => newId())
  const [name, setName] = useState('')
  const { mutate, isPending, error } = useCreateWorkspace()
  return (
    <Dialog
      title="New workspace"
      about="For a company, a team or work of your own. It has its own window and its own projects."
      top={<WindowPicture name={name.trim()} />}
      action="Create workspace"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => mutate({ id, name: name.trim() }, { onSuccess: onCreated })}
      onClose={onClose}
    >
      <Name value={name} onChange={setName} />
      <p className={styles.apart}>Nothing of it shows in your other workspaces. Only Home sees them all.</p>
    </Dialog>
  )
}
