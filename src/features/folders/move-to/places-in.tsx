import type { ReactNode } from 'react'

import { Icon } from '@components/controls'
import type { Destination } from '@ipc/types/destination'
import type { Folder } from '@ipc/types/folder'
import type { ItemsOfPlace } from '@ipc/types/items-of-place'
import { type Movable, pathTo, treeOf, type WorkspaceToMoveTo } from '@records/folder'
import { Mark } from '@records/project'
import { WorkspaceMark } from '@records/workspace'

/** Somewhere that a thing can go. */
export interface Place {
  /** Its own among all places: the workspace that an older Strander's projects were put into has the id of one of them. */
  readonly id: string
  readonly to: Destination
  readonly name: string
  /** Its name after those of what it is in, for the search. */
  readonly path: string
  readonly depth: number
  readonly icon: ReactNode
  /** Whether the thing is right there. */
  readonly isHere: boolean
}

/** The folders as the contents have them from the top. */
const inOrder = (folders: readonly Folder[]): readonly Folder[] => {
  type Rows = ReturnType<typeof treeOf>
  const flat = (rows: Rows): Folder[] => rows.flatMap((row) => (row.folder ? [row.folder, ...flat(row.rows)] : []))
  return flat(treeOf(folders, []))
}

/** Everything in a workspace that the thing can go to, each place with its folders right below it. */
export const placesIn = (
  { workspace, folders, projects }: WorkspaceToMoveTo,
  what: Movable,
  from: ItemsOfPlace
): readonly Place[] => {
  const workspaceId = workspace.id
  const within = (
    projectId: string | null,
    folders: readonly Folder[],
    top: Pick<Place, 'name' | 'path' | 'icon'>
  ): readonly Place[] => {
    const isOwn = workspaceId === from.workspaceId && projectId === from.projectId
    const isTop = isOwn && what.from === null
    // The heading names the workspace already.
    const hasTop = !(isTop && projectId === null)
    const rows = inOrder(folders)
      // A folder goes neither into itself nor into one that is in it.
      .filter((folder) => !isOwn || !pathTo(folders, folder.id).some(({ id }) => id === what.id))
      .map((folder): Place => {
        const path = pathTo(folders, folder.id)
        return {
          id: folder.id,
          to: { workspaceId, projectId, folderId: folder.id },
          name: folder.name,
          path: [...(projectId ? [top.name] : []), ...path.map(({ name }) => name)].join(' / '),
          depth: path.length - (hasTop ? 0 : 1),
          icon: <Icon name="folder" />,
          isHere: isOwn && folder.id === what.from
        }
      })
    const own: Place = {
      ...top,
      id: projectId ?? `workspace ${workspaceId}`,
      to: { workspaceId, projectId, folderId: null },
      depth: 0,
      isHere: isTop
    }
    return hasTop ? [own, ...rows] : rows
  }
  return [
    ...within(null, folders, {
      name: workspace.name,
      path: workspace.name,
      icon: <WorkspaceMark workspace={workspace} size="small" />
    }),
    ...projects.flatMap(({ project: { id, colour, details }, folders }) =>
      within(id, folders, {
        name: details.name,
        path: details.name,
        icon: <Mark name={details.name} colour={colour} size="small" />
      })
    )
  ]
}
