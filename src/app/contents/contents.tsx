import type { FC } from 'react'

import { SCRATCHES } from '@app/places'
import { Banner, IconButton } from '@components/controls'
import { Panel } from '@components/panel'
import type { CommandError } from '@ipc/types/command-error'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Workspace } from '@ipc/types/workspace'
import { type Movable, type Row, type Spot, treeOf } from '@records/folder'
import { errorWords } from '@records/words'
import styles from './contents.module.css'
import { EmptyContents } from './empty-contents'
import { KindFilter, NewMenu } from './header'
import type { Listed } from './lists'
import { type ContentsActions, ContentsMenu, foldersOf, useRowMenu } from './menu'
import { ContentsTree, FIRST, useFolding, useOpenItem } from './tree'

const NONE: readonly never[] = []

export interface ContentsProps extends ContentsActions {
  readonly workspace: Workspace
  /** The name of the project that they are the contents of, or nothing for the workspace itself. */
  readonly projectName?: string
  /** What the open project holds, or the workspace outside its projects. Nothing until both are read. */
  readonly items?: readonly ItemSummary[]
  readonly folders?: readonly Folder[]
  /** The id of the item or of the list on screen, or nothing for the home page. */
  readonly openId?: string
  /** The ids of the folders that are open. */
  readonly openRows: ReadonlySet<string>
  readonly onOpenRows: (ids: ReadonlySet<string>) => void
  /** Opens folders beside the ones that are open. */
  readonly onReveal: (ids: readonly string[]) => void
  /** What cannot be created now, because the list it goes into is not read. */
  readonly blocked: readonly Listed[]
  /** Why the folders are not here. */
  readonly error: CommandError | null
  /** Reads the folders again. */
  readonly onRetry: () => void
  readonly onHome: () => void
  readonly onMove: (what: Movable, spot: Spot) => void
  readonly onHide: () => void
  /** Whether the menu of what can be created is open, which a key opens too. */
  readonly isNewOpen: boolean
  readonly onNewOpen: (isOpen: boolean) => void
  /** Asks for a pinned note on the home page of what is open. */
  readonly onPinNote: () => void
  /** Asks for a tracker, for a folder of code and for any other folder. */
  readonly onTrack: () => void
  readonly onLinkCode: () => void
  readonly onLinkFolder: () => void
  /** Asks for a reminder. */
  readonly onRemind: () => void
}

/**
 * What is in the open project, or in the workspace itself, in the folders that people made: one Tab stop, in which the
 * arrow keys move and Return goes to a row. It has every item, because a person looks for one where they put it, and
 * draws the rows in sight alone.
 */
export const Contents: FC<ContentsProps> = ({
  workspace,
  projectName,
  items = NONE,
  folders,
  openId,
  openRows,
  onOpenRows,
  onReveal,
  blocked,
  error,
  onRetry,
  onHome,
  onMove,
  onHide,
  isNewOpen,
  onNewOpen,
  onPinNote,
  onTrack,
  onLinkCode,
  onLinkFolder,
  onRemind,
  ...on
}) => {
  const allFolders = folders ?? NONE
  const own = items.filter(({ kind }) => kind !== 'scratch')
  const isOfProject = projectName !== undefined
  const isOfHome = workspace.isPersonal && !isOfProject
  const folding = useFolding({ folders: allFolders, items: own, isOfProject, openRows, onOpenRows })
  const { kind, kinds, folderIds, isOpen, setOpen, setOpenIn } = folding
  const rows = folders ? treeOf(folders, own, kind) : NONE
  const scratchRows = treeOf(
    [],
    items.filter(({ kind }) => kind === 'scratch')
  )
  /** The rows that are not in a folded folder, from the top. */
  const inSight = (rows: readonly Row[]): readonly string[] =>
    rows.flatMap((row) => [row.id, ...(row.folder && isOpen(row.id) ? inSight(row.rows) : [])])
  const item = items.find(({ id }) => id === openId)
  const { list, isInFolder, showAgain } = useOpenItem({
    folders: allFolders,
    item,
    rowsInSight: () => [
      ...FIRST,
      ...inSight(rows),
      ...(scratchRows.length > 0 ? [SCRATCHES] : []),
      ...(isOpen(SCRATCHES) ? inSight(scratchRows) : [])
    ],
    onReveal
  })
  const { menu, target, openMenu, closeMenu, onContextMenu, onKeyDown } = useRowMenu(allFolders, items, on)
  const menuFolders = target ? foldersOf(target, allFolders, folderIds) : NONE
  const place = { folders, blocked, isInProject: isOfProject, on }
  const name = isOfProject ? 'Contents' : workspace.name

  return (
    <Panel
      label={name}
      side="left"
      property="--width-contents"
      actions={
        <>
          <NewMenu
            {...place}
            workspace={workspace}
            projectName={projectName}
            isOpen={isNewOpen}
            onOpenChange={onNewOpen}
            onPinNote={onPinNote}
            onTrack={onTrack}
            onLinkCode={onLinkCode}
            onLinkFolder={onLinkFolder}
            onRemind={onRemind}
          />
          <IconButton
            icon="target"
            label="Show the open item"
            isDisabled={!item}
            onPress={() => {
              folding.uncover(item, isInFolder)
              showAgain()
            }}
          />
          <IconButton icon="expand" label="Expand all" onPress={() => setOpen(new Set(folderIds))} />
          <IconButton icon="collapse" label="Collapse all" onPress={() => setOpen(new Set())} />
        </>
      }
      hide={{ label: 'Hide contents', onPress: onHide }}
    >
      {kinds.length > 0 && <KindFilter kinds={kinds} kind={kind} onKind={folding.showKind} />}
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
        </div>
      )}
      <div
        className={styles.rows}
        data-keys="contents"
        onContextMenu={onContextMenu}
        onKeyDownCapture={onKeyDown}
        // On a Mac, a press with the Control key asks for the menu, and opens nothing.
        onPointerDownCapture={(event) => {
          if (event.ctrlKey) {
            event.stopPropagation()
          }
        }}
        onDragStartCapture={(event) => {
          // Strander's own rows stay where they are.
          const row = (event.target as Element).closest('[role=row]')
          if (row?.hasAttribute('data-fixed')) {
            event.preventDefault()
          }
        }}
      >
        <ContentsTree
          listRef={list}
          label={name}
          isOfHome={isOfHome}
          rows={rows}
          scratchRows={scratchRows}
          folders={allFolders}
          items={items}
          folding={folding}
          openId={openId}
          menuId={menu?.id}
          onMenu={openMenu}
          onHome={onHome}
          onOpen={on.onOpen}
          onMove={onMove}
        />
        <EmptyContents
          workspace={isOfProject ? undefined : workspace}
          folders={folders}
          count={items.length}
          onNew={() => onNewOpen(true)}
        />
      </div>
      {menu && target && (
        <ContentsMenu
          {...place}
          target={target}
          isNew={menu.isNew}
          at={menu.at}
          onFold={menuFolders.length > 0 ? (isOpening) => setOpenIn(menuFolders, isOpening) : undefined}
          onClose={closeMenu}
        />
      )}
    </Panel>
  )
}
