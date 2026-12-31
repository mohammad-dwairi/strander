import { type FC, useState } from 'react'

import { type ChosenLink, typedAddress, webAddress } from '@components/links'
import { PickDialog } from '@components/lists'
import type { CommandError } from '@ipc/types/command-error'
import type { FoundRecord } from '@ipc/types/found-record'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { FileRoot } from '@records/codebase'
import { useProjects } from '@records/project'
import { errorWords } from '@records/words'
import { useWorkspaceName } from '@records/workspace'
import { fileRows } from './file-rows'
import { noLinkRow, webRow } from './own-rows'
import { recordRows } from './record-rows'
import { useNear } from './use-near'
import { useSought } from './use-sought'

export interface LinkPickerProps {
  /** The item that the link is in. */
  readonly place: ItemOfPlace
  /** Those of its project. */
  readonly roots: readonly FileRoot[]
  /** Where the link leads to now, when there is one already. */
  readonly href?: string
  readonly onPick: (link: ChosenLink) => void
  readonly onClose: () => void
}

const nothingWords = (sought: string, isLooking: boolean, error?: CommandError | null) => {
  if (error) {
    return errorWords(error)
  }
  if (isLooking) {
    return 'Looking…'
  }
  return sought ? 'Nothing has that.' : 'Type a name or paste an address.'
}

/**
 * Finds what a text is to link to: everything that was written in the workspace, what is in the project of the item
 * first, then the files of its codebases and linked folders, and an address of the web that is typed or pasted.
 */
export const LinkPicker: FC<LinkPickerProps> = ({ place, roots, href, onPick, onClose }) => {
  const { workspaceId, projectId } = place
  const before = webAddress(href) ? href! : ''
  const [typed, setTyped] = useState(before)
  const sought = typed.trim()
  const { isAddress, records, files, isLooking, error } = useSought(place, roots, sought)
  const near = useNear(place)
  const projects = useProjects(workspaceId)
  const workspaceName = useWorkspaceName(workspaceId)

  const placeOf = (record: FoundRecord) => {
    if (record.what.type === 'project' || record.projectId === projectId) {
      return undefined
    }
    return record.projectId ? projects.data?.find(({ id }) => id === record.projectId)?.details.name : workspaceName
  }
  const address = typedAddress(sought)
  const web = address ? [webRow(address)] : []
  const rows = [
    ...(isAddress ? web : []),
    ...(sought ? [] : near),
    ...recordRows(records, projectId, placeOf),
    ...fileRows(files, roots.length > 1),
    // `shop.com` can be a file too, and is an address when nothing has that name.
    ...(isAddress ? [] : web),
    ...(href && sought === before ? [noLinkRow] : [])
  ]
  return (
    <PickDialog
      title={href ? 'Change the link' : 'Link to'}
      find="Find anything, or paste an address"
      typed={before}
      rows={rows}
      isLooking={isLooking}
      onType={setTyped}
      noMatch={nothingWords(sought, isLooking, error)}
      onPick={(id) => {
        const { href, words } = rows.find((row) => row.id === id)!
        onPick({ href, words })
      }}
      onClose={onClose}
    />
  )
}
