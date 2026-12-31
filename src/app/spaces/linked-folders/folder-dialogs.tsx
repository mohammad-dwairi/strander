import type { FC } from 'react'
import { flushSync } from 'react-dom'

import { afterFocusReturns } from '@components/controls'
import { type CodeTarget, DeleteCode, NewCode, type NewCodePlace, RenameCode } from '@features/code'
import { LinkFolder, MoveEntries, UnlinkFolder } from '@features/linked-folders'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import type { CodeFiles } from '@records/codebase'
import { entryAt, type EntryOnMac, folderTabAt, folderTabId, linkedName } from '@records/linked-folder'
import type { Entries } from './use-entries'

/** What a dialog asks about. The ways are those in the tree. */
export type Asked =
  | { readonly for: 'link' }
  | { readonly for: 'unlink'; readonly id: string }
  | { readonly for: 'new'; readonly at: NewCodePlace }
  | { readonly for: 'name'; readonly target: CodeTarget }
  | { readonly for: 'delete'; readonly targets: readonly CodeTarget[] }
  | { readonly for: 'move'; readonly targets: readonly CodeTarget[] }

export interface FolderDialogsProps {
  readonly asked: Asked
  readonly place: LinkedFoldersOfProject
  readonly linked: readonly LinkedFolder[]
  readonly files: CodeFiles
  readonly entries: Entries
  /** The ids of all that has a tab. */
  readonly tabs: readonly string[]
  readonly onOpen: (id: string) => void
  readonly onCloseTabs: (ids: readonly string[]) => void
  readonly onShow: () => void
  readonly onCodebase: (id: string) => void
  readonly onClose: () => void
}

/** The dialogs in which folders are linked and unlinked, and in which what is in them is created, named, moved or deleted. */
export const FolderDialogs: FC<FolderDialogsProps> = ({
  asked,
  place,
  linked,
  files,
  entries,
  tabs,
  onOpen,
  onCloseTabs,
  onShow,
  onCodebase,
  onClose
}) => {
  const placeOf = ({ folderId }: EntryOnMac) => ({ ...place, id: folderId })
  switch (asked.for) {
    case 'link':
      return (
        <LinkFolder
          place={place}
          onLinked={() => {
            onClose()
            onShow()
          }}
          onCodebase={({ id }) => {
            onClose()
            onCodebase(id)
          }}
          onClose={onClose}
        />
      )
    case 'unlink': {
      const folder = linked.find(({ id }) => id === asked.id)
      return (
        folder && (
          <UnlinkFolder
            place={place}
            folder={folder}
            onUnlinked={() => {
              files.drop(folder.id)
              onCloseTabs(tabs.filter((id) => folderTabAt(id)?.folderId === folder.id))
              onClose()
            }}
            onClose={onClose}
          />
        )
      )
    }
    case 'new': {
      const { folderId, path } = entryAt(asked.at.folder)
      const folder = linked.find(({ id }) => id === folderId)
      return (
        folder && (
          <NewCode
            folder={path}
            isFolder={asked.at.isFolder}
            place={{ ...place, id: folderId }}
            of={linkedName(folder)}
            onCreated={(path) => {
              const entry = { folderId, path }
              flushSync(onClose)
              entries.show(entry)
              if (!asked.at.isFolder) {
                onOpen(folderTabId(entry))
                afterFocusReturns(() => void files.goTo(placeOf(entry), path))
              }
            }}
            onClose={onClose}
          />
        )
      )
    }
    case 'name': {
      const entry = entryAt(asked.target.path)
      return (
        <RenameCode
          place={placeOf(entry)}
          files={files}
          path={entry.path}
          isFolder={asked.target.isFolder}
          help="It has the new name on your Mac too."
          onRenamed={(path) => {
            entries.follow([{ from: entry, to: { ...entry, path } }])
            onClose()
          }}
          onClose={onClose}
        />
      )
    }
    case 'delete':
      return (
        <DeleteCode
          targets={asked.targets.map(({ path, isFolder }) => {
            const entry = entryAt(path)
            return { codebase: placeOf(entry), path: entry.path, isFolder }
          })}
          files={files}
          onDeleted={(gone) => entries.forget(gone.map(({ codebase, path }) => ({ folderId: codebase.id, path })))}
          onClose={onClose}
        />
      )
    case 'move': {
      const moved = asked.targets.map(({ path }) => entryAt(path))
      return (
        <MoveEntries
          place={place}
          linked={linked}
          entries={moved}
          onMove={(into) => {
            entries.move(moved, into)
            onClose()
          }}
          onClose={onClose}
        />
      )
    }
  }
}
