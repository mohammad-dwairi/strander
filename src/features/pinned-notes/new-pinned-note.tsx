import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { useCreatePinnedNote } from '@records/pinned-note'
import { Form } from './form'
import { NotePicture } from './note-picture'

export interface NewPinnedNoteProps {
  readonly workspace: Workspace
  /** The project whose home page it will be on. Without one it is that of the workspace. */
  readonly project?: Project
  readonly onPosted: () => void
  readonly onClose: () => void
}

/** Asks for a new pinned note. */
export const NewPinnedNote: FC<NewPinnedNoteProps> = ({ workspace, project, onPosted, onClose }) => {
  const [id] = useState(() => newId())
  const create = useCreatePinnedNote()
  const place = { workspaceId: workspace.id, projectId: project?.id ?? null }
  const page = project?.details.name ?? (workspace.isPersonal ? 'Home' : workspace.name)
  return (
    <Form
      title="New pinned note"
      action="Pin note"
      about={`It stays at the top of ${page} until you delete it.`}
      picture={(details) => <NotePicture workspace={workspace} project={project} details={details} />}
      isPending={create.isPending}
      error={create.error}
      onSubmit={(details) => create.mutate({ ...place, id, details }, { onSuccess: onPosted })}
      onClose={onClose}
    />
  )
}
