import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Dialog, Icon } from '@components/controls'
import type { Codebase } from '@ipc/types/codebase'
import type { CodebasesOfProject } from '@ipc/types/codebases-of-project'
import { useLinkCodebase } from '@records/codebase'
import { useProjects } from '@records/project'
import { errorWords } from '@records/words'
import { FolderPicture } from './folder-picture'
import styles from './link-codebase.module.css'

export interface LinkCodebaseProps {
  readonly place: CodebasesOfProject
  readonly onLinked: (codebase: Codebase) => void
  readonly onClose: () => void
}

/** Says what a link allows, and then lets the person choose the folder in the dialog of the system. */
export const LinkCodebase: FC<LinkCodebaseProps> = ({ place, onLinked, onClose }) => {
  const [id] = useState(() => newId())
  const project = useProjects(place.workspaceId).data?.find(({ id }) => id === place.projectId)
  const link = useLinkCodebase()
  return (
    <Dialog
      title="Link a codebase"
      about="A folder of code on this Mac, with its files and its Git beside your documents."
      top={<FolderPicture project={project} />}
      action="Choose folder"
      isPending={link.isPending}
      problem={link.error ? errorWords(link.error) : undefined}
      onSubmit={() =>
        link.mutate(
          { ...place, id },
          {
            // Whoever leaves the dialog of the system has changed their mind.
            onSuccess: (linked) => (linked ? onLinked(linked) : onClose())
          }
        )
      }
      onClose={onClose}
    >
      <ul className={styles.means}>
        <li>
          <Icon name="pencil" />
          Strander can read and change the files in it, and nothing beside it.
        </li>
        <li>
          <Icon name="branch" />
          If the folder has Git, Strander runs Git there too.
        </li>
        <li>
          <Icon name="warning" />A folder can hold settings that start programs, so link only one that you trust.
        </li>
      </ul>
    </Dialog>
  )
}
