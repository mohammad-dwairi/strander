import type { FC, MouseEvent, RefObject } from 'react'
import { Tree, Virtualizer } from 'react-aria-components'

import { SCRATCHES } from '@app/places'
import { Icon } from '@components/controls'
import { ROW_HEIGHT, treeStyles } from '@components/lists'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Movable, Row, Spot } from '@records/folder'
import { KindIcon, kindWords } from '@records/item'
import { ContentsRow, type OpenRowMenu } from './contents-row'
import { FixedRow } from './fixed-row'
import { FIRST, HOME } from './fixed-rows'
import { RowLayout } from './row-layout'
import type { Folding } from './use-folding'
import { useRowDrag } from './use-row-drag'

export interface ContentsTreeProps {
  readonly listRef: RefObject<HTMLDivElement | null>
  readonly label: string
  /** Whether they are those of Home itself, whose page has the day. */
  readonly isOfHome: boolean
  readonly rows: readonly Row[]
  readonly scratchRows: readonly Row[]
  readonly folders: readonly Folder[]
  readonly items: readonly ItemSummary[]
  readonly folding: Folding
  /** The id of the item or of the list on screen, or nothing for the home page. */
  readonly openId?: string
  /** The id of the row whose menu is open. */
  readonly menuId?: string
  readonly onMenu: OpenRowMenu
  readonly onHome: () => void
  readonly onOpen: (id: string) => void
  readonly onMove: (what: Movable, spot: Spot) => void
}

/** The rows of the contents, of which those in sight alone are drawn. */
export const ContentsTree: FC<ContentsTreeProps> = ({
  listRef,
  label,
  isOfHome,
  rows,
  scratchRows,
  folders,
  items,
  folding,
  openId,
  menuId,
  onMenu,
  onHome,
  onOpen,
  onMove
}) => {
  const { folderIds, isOpen, setOpen, setOpenIn } = folding
  const dragAndDropHooks = useRowDrag({ folders, items, first: FIRST, onMove })
  const press = (id: string) => {
    if (folderIds.includes(id)) {
      setOpenIn([id], !isOpen(id))
    } else if (id === HOME) {
      onHome()
    } else {
      onOpen(id)
    }
  }
  /** The row of what is open is chosen already, so that a press on it is no choice. It still says where the person wants to be. */
  const pressOpen = ({ target }: MouseEvent) => {
    const pressed = target as Element
    if (openId && !pressed.closest('button') && pressed.closest('[role=row][aria-selected=true]')) {
      onOpen(openId)
    }
  }
  const drawRow = (row: Row) => <ContentsRow key={row.id} row={row} isOpen={isOpen} menuId={menuId} onMenu={onMenu} />
  return (
    <Virtualizer layout={RowLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
      <Tree
        ref={listRef}
        aria-label={label}
        className={treeStyles.list}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[openId ?? HOME]}
        onSelectionChange={(keys) => [...keys].forEach((key) => press(String(key)))}
        onClickCapture={pressOpen}
        expandedKeys={folderIds.filter(isOpen)}
        onExpandedChange={(ids) => setOpen(new Set([...ids].map(String)))}
        dragAndDropHooks={dragAndDropHooks}
      >
        <FixedRow
          id={HOME}
          name={isOfHome ? 'Today' : 'Overview'}
          icon={<Icon name={isOfHome ? 'home' : 'page'} />}
          hasMenu={menuId === HOME}
        />
        {rows.map(drawRow)}
        {scratchRows.length > 0 && (
          <FixedRow
            id={SCRATCHES}
            name={kindWords.scratch.many}
            icon={<KindIcon kind="scratch" />}
            isOpen={isOpen(SCRATCHES)}
            hasMenu={menuId === SCRATCHES}
          >
            {scratchRows.map(drawRow)}
          </FixedRow>
        )}
      </Tree>
    </Virtualizer>
  )
}
