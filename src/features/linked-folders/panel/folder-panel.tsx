import { type FC, useState } from 'react'

import { Banner, IconButton } from '@components/controls'
import { Panel } from '@components/panel'
import { type CodeTarget, FileTree, type NewCodePlace } from '@features/code'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { type EntryOnMac, linkedName, useLinkedEntries } from '@records/linked-folder'
import { errorWords } from '@records/words'
import { EntryMenu } from './entry-menu'
import styles from './folder-panel.module.css'
import { NoFolder } from './no-folder'
import { useEntryDrag } from './use-entry-drag'

/** What can be done with the rows, each of which goes by its way in the tree. */
export interface EntryActions {
  /** Opens a file in the app with that identifier. */
  readonly onOpenIn: (path: string, app: string) => void
  /** Asks for the name of a new file or folder. */
  readonly onCreate: (place: NewCodePlace) => void
  /** Asks for another name. */
  readonly onRename: (target: CodeTarget) => void
  /** Asks before files and folders go to the Trash. */
  readonly onDelete: (targets: readonly CodeTarget[]) => void
  /** Asks for the folder that they go into. */
  readonly onMoveTo: (targets: readonly CodeTarget[]) => void
  readonly onCopy: (targets: readonly CodeTarget[]) => void
  /** Copies what was copied last into a folder. */
  readonly onPaste: (folder: string) => void
  /** Asks before a linked folder is taken out of the project. */
  readonly onUnlink: (id: string) => void
}

export interface FolderPanelProps {
  readonly place: LinkedFoldersOfProject
  /** Nothing until they are read. */
  readonly linked?: readonly LinkedFolder[]
  readonly error: CommandError | null
  readonly onRetry: () => void
  /** Why the last files did not move, were not copied or did not open. */
  readonly problem?: string
  readonly onDismiss: () => void
  /** The way of the file on screen, in the tree. */
  readonly openPath?: string
  readonly onOpen: (path: string) => void
  readonly newEntry?: { readonly path: string }
  readonly isAsking: boolean
  readonly open: ReadonlySet<string>
  readonly onOpenFolders: (change: (open: ReadonlySet<string>) => ReadonlySet<string>) => void
  readonly onLink: () => void
  readonly on: EntryActions
  readonly canPaste: boolean
  /** Moves what was dragged. */
  readonly onMove: (entries: readonly EntryOnMac[], into: EntryOnMac) => void
  readonly onHide: () => void
}

const NONE: readonly never[] = []

/** The linked folders of a project in one tree, in which the files are used as in the Finder. */
export const FolderPanel: FC<FolderPanelProps> = ({
  place,
  linked,
  error,
  onRetry,
  problem,
  onDismiss,
  onLink,
  on,
  canPaste,
  onMove,
  onHide,
  ...tree
}) => {
  /** Counts how often the person asked for the open file. */
  const [asked, setAsked] = useState(0)
  const { folders, failed, readAgain } = useLinkedEntries(place, linked ?? NONE, tree.open)
  const titles = new Map(linked?.map((folder) => [folder.id, linkedName(folder)]))
  const ways = new Set(
    folders.flatMap(({ path, entries }) =>
      entries.flatMap(({ name, isFolder }) => (isFolder ? (path ? `${path}/${name}` : name) : []))
    )
  )
  const dragAndDropHooks = useEntryDrag(
    (path) => ways.has(path),
    (path) => titles.has(path),
    onMove
  )
  /** Without the linked folders themselves, which stay where they are. */
  const within = (targets: readonly CodeTarget[] = NONE) => targets.filter(({ path }) => !titles.has(path))

  return (
    <Panel
      label="Linked folders"
      side="left"
      property="--width-contents"
      actions={
        <>
          <IconButton icon="plus" label="Link a folder" onPress={onLink} />
          {titles.size > 0 && (
            <>
              <IconButton
                icon="target"
                label="Show the open file"
                isDisabled={tree.openPath === undefined}
                onPress={() => setAsked(asked + 1)}
              />
              <IconButton icon="collapse" label="Collapse all" onPress={() => tree.onOpenFolders(() => new Set())} />
            </>
          )}
        </>
      }
      hide={{ label: 'Hide linked folders', onPress: onHide }}
    >
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
        </div>
      )}
      {problem && (
        <div className={styles.problem}>
          <Banner onDismiss={onDismiss}>{problem}</Banner>
        </div>
      )}
      {failed.map(({ folder, error }) => (
        <div key={folder.id} className={styles.problem}>
          <Banner title={linkedName(folder)} onRetry={readAgain}>
            {errorWords(error)}
          </Banner>
        </div>
      ))}
      {linked?.length === 0 && <NoFolder onLink={onLink} />}
      {titles.size > 0 && (
        <FileTree
          {...tree}
          label="Files of the linked folders"
          folders={folders}
          titles={titles}
          asked={asked}
          dragAndDropHooks={dragAndDropHooks}
          onKey={(key, all, folder) => {
            const targets = within(all)
            if (key === 'paste') {
              on.onPaste(folder)
            } else if (key === 'copy' && targets.length > 0) {
              on.onCopy(targets)
            } else if (key === 'delete' && targets.length > 0) {
              on.onDelete(targets)
            } else if (key === 'rename' && targets.length === 1) {
              on.onRename(targets[0])
            }
          }}
          menuOf={(menu) =>
            // The space below the rows is in no folder.
            menu.path && (
              <EntryMenu
                key={menu.path}
                {...menu}
                place={place}
                targets={within(menu.targets)}
                rootName={titles.get(menu.path)}
                canPaste={canPaste}
                on={on}
              />
            )
          }
        />
      )}
    </Panel>
  )
}
