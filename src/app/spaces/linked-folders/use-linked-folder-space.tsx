import { useState } from 'react'

import { StripeSwitch } from '@app/shell'
import type { Tab } from '@app/tabs'
import { FileMenu, FileState } from '@features/code'
import { FolderPanel, LinkedFilePage } from '@features/linked-folders'
import { type CodeFiles, codeTitle, FileIcon, nameOf } from '@records/codebase'
import {
  entryAt,
  fileIdOf,
  folderTabAt,
  folderTabId,
  linkedName,
  treePathOf,
  useLinkedFolders
} from '@records/linked-folder'
import { type Asked, FolderDialogs } from './folder-dialogs'
import { type EntriesOptions, useEntries } from './use-entries'

export interface LinkedFolderSpaceProps extends Pick<EntriesOptions, 'onGone' | 'onMoved'> {
  readonly workspaceId: string
  readonly projectId?: string
  readonly files: CodeFiles
  readonly tabs: readonly string[]
  /** The id of the tab on screen, in the side in use. */
  readonly openId?: string
  readonly onOpen: (id: string) => void
  readonly onClose: (ids: readonly string[]) => void
  /** Shows the panel. */
  readonly onShow: () => void
  /** Shows a codebase that the person linked instead of a folder. */
  readonly onCodebase: (id: string) => void
  /** Opens a file, by its id among those that are open, in the app with that identifier. */
  readonly onOpenIn: (id: string, app: string) => void
}

/** What each part of the window shows of the folders of the Mac that are linked to a project. */
export const useLinkedFolderSpace = ({
  workspaceId,
  projectId,
  files,
  tabs,
  openId,
  onOpen,
  onClose,
  onGone,
  onMoved,
  onShow,
  onCodebase,
  onOpenIn
}: LinkedFolderSpaceProps) => {
  const folders = useLinkedFolders(workspaceId, projectId)
  const linked = folders.data ?? []
  const place = projectId ? { workspaceId, projectId } : undefined
  const entries = useEntries({ place, linked, files, onGone, onMoved })
  const [asked, setAsked] = useState<Asked>()

  /** The file of a tab, with its folder, once that is known. */
  const fileOf = (id?: string) => {
    const entry = place && folderTabAt(id)
    const folder = entry && linked.find((one) => one.id === entry.folderId)
    return folder && { ...entry, folder }
  }
  const open = fileOf(openId)

  return {
    /** The switch of the panel, for the strip at the left. */
    button: (isShown: boolean, onPress: () => void) =>
      place && <StripeSwitch name="Linked folders" icon="mac" isOn={isShown} onPress={onPress} />,

    panel: (onHide: () => void) =>
      place && (
        <FolderPanel
          key={projectId}
          place={place}
          linked={folders.data}
          error={folders.error}
          onRetry={() => void folders.refetch()}
          problem={entries.problem}
          onDismiss={entries.dismiss}
          openPath={open && treePathOf(open)}
          onOpen={(path) => onOpen(folderTabId(entryAt(path)))}
          newEntry={entries.newEntry}
          isAsking={asked !== undefined}
          open={entries.open}
          onOpenFolders={entries.changeFolders}
          onLink={() => setAsked({ for: 'link' })}
          on={{
            onCreate: (at) => setAsked({ for: 'new', at }),
            onRename: (target) => setAsked({ for: 'name', target }),
            onDelete: (targets) => setAsked({ for: 'delete', targets }),
            onMoveTo: (targets) => setAsked({ for: 'move', targets }),
            onCopy: (targets) => entries.copy(targets.map(({ path }) => entryAt(path))),
            onPaste: (folder) => entries.paste(entryAt(folder)),
            onUnlink: (id) => setAsked({ for: 'unlink', id })
          }}
          canPaste={entries.canPaste}
          onMove={entries.move}
          onHide={onHide}
        />
      ),

    dialogs: place && asked && (
      <FolderDialogs
        asked={asked}
        place={place}
        linked={linked}
        files={files}
        entries={entries}
        tabs={tabs}
        onOpen={onOpen}
        onCloseTabs={onClose}
        onShow={onShow}
        onCodebase={onCodebase}
        onClose={() => setAsked(undefined)}
      />
    ),
    isCovered: asked !== undefined,

    /** Asks for a folder to link. */
    link: () => setAsked({ for: 'link' }),

    /** Whether the folder of a tab is not linked any more. */
    isGone: (id: string) => folders.data !== undefined && !fileOf(id),

    /** The tab with that id, or nothing for a tab of anything else. */
    tab: (id: string): Tab | undefined => {
      const file = fileOf(id)
      if (!file) {
        return undefined
      }
      const { folder, path } = file
      const others = tabs.flatMap((id) => {
        const other = folderTabAt(id)
        return other?.folderId === folder.id ? other.path : []
      })
      return {
        id,
        icon: <FileIcon name={nameOf(path)} />,
        title: codeTitle(path, others),
        // With one linked folder there is nothing to tell apart.
        of: linked.length > 1 ? linkedName(folder) : undefined,
        path: { full: `${folder.folder}/${path}` }
      }
    },

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf: (id?: string) => {
      const file = fileOf(id)
      if (!file || !place) {
        return { isOpen: false }
      }
      const { folder, path } = file
      const fileId = fileIdOf(file)
      const openIn = (app: string) => onOpenIn(fileId, app)
      return {
        isOpen: true,
        /** The id that it has among the files that are open. */
        fileId,
        /** Where it is, from its linked folder. */
        path: { of: linkedName(folder), path },
        way: [linkedName(folder), ...path.split('/')],
        page: (
          <LinkedFilePage key={id} folder={{ ...place, id: folder.id }} path={path} files={files} onOpenIn={openIn} />
        ),
        actions: (
          <>
            <FileState id={fileId} files={files} />
            <FileMenu onOpenIn={openIn} />
          </>
        )
      }
    }
  }
}

export type LinkedFolderSpace = ReturnType<typeof useLinkedFolderSpace>
