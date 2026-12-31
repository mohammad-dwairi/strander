import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Dialog, Icon } from '@components/controls'
import { FolderPicture } from '@features/code'
import type { Codebase } from '@ipc/types/codebase'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { useLinkChosen, useLinkFolder } from '@records/linked-folder'
import { useProjects } from '@records/project'
import { errorWords } from '@records/words'

export interface LinkFolderProps {
  readonly place: LinkedFoldersOfProject
  readonly onLinked: (folder: LinkedFolder) => void
  /** Called when the person links it as a codebase instead. */
  readonly onCodebase: (codebase: Codebase) => void
  readonly onClose: () => void
}

/** Lets the person choose a folder in the dialog of the system, and proposes a codebase for one that has Git. */
export const LinkFolder: FC<LinkFolderProps> = ({ place, onLinked, onCodebase, onClose }) => {
  const [id] = useState(() => newId())
  const project = useProjects(place.workspaceId).data?.find(({ id }) => id === place.projectId)
  const link = useLinkFolder()
  const linkChosen = useLinkChosen()
  const linked = { ...place, id }

  if (link.data?.is === 'has-git') {
    const { name } = link.data
    const linkAs = (as: 'folder' | 'codebase') =>
      linkChosen.mutate(
        { place: linked, as },
        { onSuccess: (linked) => (linked.as === 'folder' ? onLinked(linked.folder) : onCodebase(linked.codebase)) }
      )
    return (
      <Dialog
        key="has-git"
        title={`Link “${name}” as a codebase instead?`}
        top={<FolderPicture project={project} name={name} where="On this Mac" />}
        action="Link as a codebase"
        other={{ words: 'Link as a folder', onPress: () => linkAs('folder') }}
        startsAtAction
        isPending={linkChosen.isPending}
        problem={linkChosen.error ? errorWords(linkChosen.error) : undefined}
        onSubmit={() => linkAs('codebase')}
        onClose={onClose}
      >
        <p>
          It has Git. As a codebase, you also get its changes, branches, and pull requests here, and Strander runs Git
          in it.
        </p>
      </Dialog>
    )
  }
  return (
    <Dialog
      key="link"
      title="Link a folder"
      top={
        <FolderPicture
          project={project}
          name="Your folder"
          where="On this Mac"
          gets={
            <>
              <Icon name="image" />
              <Icon name="document" />
              <Icon name="text" />
            </>
          }
        />
      }
      action="Choose folder"
      startsAtAction
      isPending={link.isPending}
      problem={link.error ? errorWords(link.error) : undefined}
      onSubmit={() =>
        link.mutate(linked, {
          onSuccess: (chosen) => {
            // Whoever leaves the dialog of the system has changed their mind.
            if (!chosen) {
              onClose()
            } else if (chosen.is === 'linked') {
              onLinked(chosen.folder)
            }
          }
        })
      }
      onClose={onClose}
    >
      <p>A normal folder of your Mac, opened in Strander. What you change here changes there too.</p>
    </Dialog>
  )
}
