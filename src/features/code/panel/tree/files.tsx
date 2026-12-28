import { type FC, type KeyboardEvent, type MouseEvent, useRef, useState } from 'react'
import { ListLayout, Tree, Virtualizer } from 'react-aria-components'

import { Banner } from '@components/controls'
import { belowRow, rowOf } from '@components/lists'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { foldersTo, nameOf, outermost, useCodeFolders } from '@records/codebase'
import { type ChangeColour, namesColour } from '@records/git'
import { errorWords } from '@records/words'
import type { CodeTarget } from '../../dialogs'
import type { CodePanelProps } from '../code-panel'
import styles from '../code-panel.module.css'
import { FileRow } from './file-row'
import { rowKeyOf } from './row-key'
import { RowMenu } from './row-menu'
import { foldersIn, inSight, ROW_HEIGHT, rowsOf } from './rows'
import { useRowFocus } from './use-row-focus'
import { useScrollToWanted } from './use-scroll-to-wanted'
import { useSelected } from './use-selected'
import { useWanted } from './use-wanted'

export interface FilesProps {
  readonly codebase: CodebaseOfProject
  readonly name: string
  readonly colours: ReadonlyMap<string, ChangeColour>
  /** The ways of what Git ignores. */
  readonly ignored?: readonly string[]
  readonly openPath?: string
  readonly onOpen: (path: string) => void
  readonly onCreate: CodePanelProps['onCreate']
  readonly onRename: CodePanelProps['onRename']
  readonly onDelete: CodePanelProps['onDelete']
  readonly newEntry: CodePanelProps['newEntry']
  readonly isAsking: boolean
  readonly open: ReadonlySet<string>
  readonly onOpenFolders: (change: (open: ReadonlySet<string>) => ReadonlySet<string>) => void
  /** Changes when the open file is to come into sight. */
  readonly asked: number
}

/** The files of a codebase as they are on the disk, in one Tab stop, of which the rows in sight alone are drawn. */
export const Files: FC<FilesProps> = ({
  codebase,
  name,
  colours,
  ignored,
  openPath,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  newEntry,
  isAsking,
  open,
  onOpenFolders,
  asked
}) => {
  const { data, error, refetch } = useCodeFolders(codebase, [...open])
  /** The menu that is open, and the way of the row it is about, which is empty for the codebase itself. */
  const [menu, setMenu] = useState<{
    readonly path: string
    readonly at: { readonly x: number; readonly y: number }
  }>()
  const [selected, setSelected] = useSelected({ openPath, asked, newEntry })
  const list = useRef<HTMLDivElement>(null)
  const rows = data ? rowsOf(data, open) : []
  const all = inSight(rows)
  const isCut = data?.some(({ isCut }) => isCut)
  // The focus goes to the wanted file, so it is only brought into sight after that.
  const wanted = useWanted({ openPath, asked, newEntry }, onOpenFolders)
  const focusProps = useRowFocus({ list, inSight: data && all, wanted, isAsking, onSelect: setSelected })
  useScrollToWanted(list, all, wanted)

  const allIgnored = new Set(ignored)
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
    if (!asked) {
      return
    }
    if (asked === 'menu') {
      selectAt(row.id)
      setMenu({ path: row.id, at: belowRow(row.element) })
    } else if (asked === 'delete') {
      onDelete(targetsAt(row.id))
    } else if (asked === 'rename') {
      const targets = targetsAt(row.id)
      if (targets.length === 1) {
        onRename(targets[0])
      }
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
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
        </div>
      )}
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
        {...focusProps}
      >
        <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
          <Tree
            ref={list}
            aria-label={`Files of ${name}`}
            className={styles.tree}
            selectionMode="multiple"
            selectionBehavior="replace"
            selectedKeys={selected}
            onSelectionChange={(keys) =>
              // The set of a selection also knows where it began, so it is kept as it is.
              setSelected(keys === 'all' ? new Set(all) : (keys as ReadonlySet<string>))
            }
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
                colourOf={(path) => namesColour(colours, allIgnored, path)}
              />
            ))}
          </Tree>
        </Virtualizer>
      </div>
      {menu && (
        <RowMenu
          name={menu.path ? nameOf(menu.path) : name}
          at={menu.at}
          folder={folderAt(menu.path)}
          targets={menu.path ? targetsAt(menu.path) : undefined}
          onCreate={onCreate}
          onRename={onRename}
          onDelete={onDelete}
          onClose={() => setMenu(undefined)}
        />
      )}
      {isCut && <p className={styles.cut}>A folder has more than 5,000 files. Not all of them are here.</p>}
    </>
  )
}
