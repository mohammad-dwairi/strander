import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Dialog } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { errorWords } from '@records/words'
import { useCreateWorkspace } from '@records/workspace'
import { calledOf, type Named, Naming } from './naming'
import styles from './new-workspace.module.css'
import { WindowPicture } from './window-picture'

export interface NewWorkspaceProps {
  readonly onCreated: (workspace: Workspace) => void
  readonly onClose: () => void
}

/** Asks for another workspace, beside Home. */
export const NewWorkspace: FC<NewWorkspaceProps> = ({ onCreated, onClose }) => {
  const [id] = useState(() => newId())
  const [named, setNamed] = useState<Named>({ name: '', initials: null })
  const called = calledOf(named)
  const { mutate, isPending, error } = useCreateWorkspace()
  return (
    <Dialog
      title="New workspace"
      about="For a company, a team or work of your own. It has its own window and its own projects."
      top={<WindowPicture {...called} />}
      action="Create workspace"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => mutate({ id, ...called }, { onSuccess: onCreated })}
      onClose={onClose}
    >
      <Naming value={named} onChange={setNamed} />
      <p className={styles.apart}>
        The badge has two letters or an emoji. Nothing of it shows in your other workspaces. Only Home sees them all.
      </p>
    </Dialog>
  )
}
