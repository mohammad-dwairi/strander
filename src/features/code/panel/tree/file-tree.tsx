import { type FC, type KeyboardEvent, type MouseEvent, type ReactNode, useRef, useState } from 'react'
import { type DragAndDropHooks, ListLayout, Tree, Virtualizer } from 'react-aria-components'

import { belowRow, ROW_HEIGHT, rowOf, treeStyles } from '@components/lists'
import type { CodeFolder } from '@ipc/types/code-folder'
import { foldersTo, outermost } from '@records/codebase'
import type { namesColour } from '@records/git'
import type { CodeTarget } from '../../dialogs'
import styles from '../code-panel.module.css'
import { FileRow } from './file-row'
import { type RowKey, rowKeyOf } from './row-key'
import { foldersIn, inSight, rowsOf } from './rows'
import { useRowFocus } from './use-row-focus'
import { useScrollToWanted } from './use-scroll-to-wanted'
import { useSelected } from './use-selected'
import { useWanted } from './use-wanted'

/** What a menu in the tree is about. */
export interface TreeMenu {
  /** The way of the row, which is empty for the space below the rows. */
  readonly path: string
  readonly at: { readonly x: number; readonly y: number }
  /** The folder that something new goes into. */
  readonly folder: string
  /** What is selected with the row, or nothing below the rows. */
  readonly targets?: readonly CodeTarget[]
  readonly onClose: () => void
}

export interface FileTreeProps {
  readonly label: string
  /** What is in the folders that are open, by their ways. The one of an empty way is the top. */
  readonly folders?: readonly CodeFolder[]
  /** What the rows are called that are whole folders of the Mac, by their ways. They stay where they are. */
  readonly titles?: ReadonlyMap<string, string>
  readonly colourOf?: (path: string) => ReturnType<typeof namesColour>
  /** The way of the file on screen. */
  readonly openPath?: string
  readonly onOpen: (path: string) => void
  /** What was created last, or got its name last, which comes into sight and is selected. */
  readonly newEntry?: { readonly path: string }
  /** Whether the person is asked about a row, over the window. */
  readonly isAsking: boolean
  /** The ways of the folders that are open. */
  readonly open: ReadonlySet<string>
  readonly onOpenFolders: (change: (open: ReadonlySet<string>) => ReadonlySet<string>) => void
  /** Changes when the open file is to come into sight. */
  readonly asked: number
  readonly menuOf: (menu: TreeMenu) => ReactNode
  /** Does what a key asks for with the rows that are selected, in the folder of the one with the focus. */
  readonly onKey: (key: RowKey, targets: readonly CodeTarget[], folder: string) => void
  /** Lets rows be dragged. */
  readonly dragAndDropHooks?: DragAndDropHooks
}

/** Files and folders as they are on the disk, in one Tab stop, of which the rows in sight alone are drawn. */
export const FileTree: FC<FileTreeProps> = ({
  label,
  folders: data,
  titles,
  colourOf,
  openPath,
  onOpen,
  newEntry,
  isAsking,
  open,
  onOpenFolders,
  asked,
  menuOf,
  onKey,
  dragAndDropHooks
}) => {
  /** The menu that is open, and the way of the row it is about, which is empty for the codebase itself. */
  const [menu, setMenu] = useState<{
    readonly path: string
    readonly at: { readonly x: number; readonly y: number }
  }>()
  const [selected, setSelected] = useSelected({ openPath, asked, newEntry })
  const list = useRef<HTMLDivElement>(null)
  const rows = data ? rowsOf(data, open, titles) : []
  const all = inSight(rows)
  const isCut = data?.some(({ isCut }) => isCut)
  // The focus goes to the wanted file, so it is only brought into sight after that.
  const wanted = useWanted({ openPath, asked, newEntry }, onOpenFolders)
  const focusProps = useRowFocus({ list, inSight: data && all, wanted, isAsking, onSelect: setSelected })
  useScrollToWanted(list, all, wanted)

  const folders = new Map(foldersIn(rows))
  // Each folder of a row is opened by itself: they come apart as soon as a file is put between them.
  const toggle = (path: string) =>
    onOpenFolders((open) => {
      const own = folders.get(path) ?? [path]
      return open.has(path) ? new Set([...open].filter((folder) => !own.includes(folder))) : new Set([...open, ...own])
    })

  /** Selects a row, unless it is among the ones that are selected. */
  const selectAt = (path: string) => {
    if (!selected.has(path)) {
      setSelected(new Set([path]))
    }
  }
  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault()
    const row = rowOf(event.target)
    row?.element.focus({ preventScroll: true })
    if (row) {
      selectAt(row.id)
    }
    setMenu({
      path: row?.id ?? '',
      at: { x: event.clientX, y: event.clientY }
    })
  }
  const openRow = (path: string) => (folders.has(path) ? toggle(path) : onOpen(path))
  /** What is done to a row is done to all that are selected with it. */
  const targetsAt = (path: string): readonly CodeTarget[] => {
    // A row in a folder that was closed since is selected, but nobody sees it.
    const seen = all.filter((path) => selected.has(path))
    return outermost(seen.length > 0 ? seen : [path]).map((path) => ({
      path,
      isFolder: folders.has(path)
    }))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const row = rowOf(event.target)
    const asked = row && rowKeyOf(event)
    // On the handle of a row, Return begins to drag it.
    if (!asked || (asked === 'open' && (event.target as Element).closest('button'))) {
      return
    }
    if (asked === 'menu') {
      selectAt(row.id)
      setMenu({ path: row.id, at: belowRow(row.element) })
    } else if (asked !== 'open') {
      onKey(asked, targetsAt(row.id), folderAt(row.id))
    } else {
      openRow(row.id)
    }
    event.preventDefault()
    event.stopPropagation()
  }
  /** The folder that something new goes into: the one of the row, or the one that its file is in. */
  const folderAt = (path: string) => (folders.has(path) ? path : (foldersTo(path).at(-1) ?? ''))

  return (
    <>
      <div
        className={styles.rows}
        onContextMenu={onContextMenu}
        data-keys="contents"
        onKeyDownCapture={onKeyDown}
        // On a Mac, a press with the Control key asks for the menu, and opens nothing.
        onPointerDownCapture={(event) => {
          if (event.ctrlKey) {
            event.stopPropagation()
          }
        }}
        // A press alone opens the row. With ⌘ or ⇧ it only selects.
        onClickCapture={(event) => {
          const { altKey, ctrlKey, metaKey, shiftKey, target } = event
          if (altKey || ctrlKey || metaKey || shiftKey) {
            return
          }
          const row = rowOf(target)
          if (row && !(target as Element).closest('button')) {
            openRow(row.id)
          }
        }}
        onDragStartCapture={(event) => {
          if (rowOf(event.target)?.element.hasAttribute('data-fixed')) {
            event.preventDefault()
          }
        }}
        {...focusProps}
      >
        <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
          <Tree
            ref={list}
            aria-label={label}
            className={treeStyles.list}
            selectionMode="multiple"
            selectionBehavior="replace"
            selectedKeys={selected}
            onSelectionChange={(keys) =>
              // The set of a selection also knows where it began, so it is kept as it is.
              setSelected(keys === 'all' ? new Set(all) : (keys as ReadonlySet<string>))
            }
            dragAndDropHooks={dragAndDropHooks}
            expandedKeys={open}
            onExpandedChange={(keys) => {
              const next = new Set([...keys].map(String))
              for (const path of folders.keys()) {
                if (next.has(path) !== open.has(path)) {
                  toggle(path)
                }
              }
            }}
          >
            {rows.map((row) => (
              <FileRow
                key={row.path}
                row={row}
                open={open}
                menuPath={menu?.path}
                colourOf={colourOf}
                isRoot={titles && ((path) => titles.has(path))}
                isDraggable={dragAndDropHooks !== undefined}
              />
            ))}
          </Tree>
        </Virtualizer>
      </div>
      {menu &&
        menuOf({
          ...menu,
          folder: folderAt(menu.path),
          targets: menu.path ? targetsAt(menu.path) : undefined,
          onClose: () => setMenu(undefined)
        })}
      {isCut && <p className={styles.cut}>A folder has more than 5,000 files. Not all of them are here.</p>}
    </>
  )
}
