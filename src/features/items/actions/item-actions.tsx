import { type FC, type ReactNode, useSyncExternalStore } from 'react'
import { VisuallyHidden } from 'react-aria-components'

import { ContextMenu, Icon, MenuItem, MenuLine, MoreMenu } from '@components/controls'
import { isUnsaved, type Writing, type Writings } from '@records/item'
import styles from './item-actions.module.css'
import { ShowItems } from './show-items'

export interface ItemActionsProps {
  readonly id: string
  readonly writings: Writings
  /** Nothing for a scratch, which is in no folder. */
  readonly onMove?: () => void
  readonly onDelete: () => void
  /** What pins it to a home page. */
  readonly pins: ReactNode
  /** Nothing for what is no document. */
  readonly onPresent?: () => void
  /** Makes a copy for others. Nothing for what no copy is made of. */
  readonly onCopyOut?: () => void
  /** Whether the file is shown that a page is made of, and what shows and hides it. Nothing for any other item. */
  readonly file?: { readonly isShown: boolean; readonly onToggle: () => void }
  /** Where the page was pressed with the right button, which opens the same menu there. */
  readonly menuAt?: { readonly x: number; readonly y: number }
  readonly onMenuClose: () => void
  /** What stands beside the menu. */
  readonly beside?: ReactNode
}

/** What can be done with the open item, and whether what is typed in it is saved. */
export const ItemActions: FC<ItemActionsProps> = ({
  id,
  writings,
  onMove,
  onDelete,
  pins,
  onPresent,
  onCopyOut,
  file,
  menuAt,
  onMenuClose,
  beside
}) => {
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(id)
  const words = writing && stateWords(writing)
  const items = (
    <>
      <ShowItems id={id} writings={writings} onPresent={onPresent} onCopyOut={onCopyOut} file={file} />
      {onMove && <MenuItem icon={<Icon name="move" />} name="Move to…" onAction={onMove} />}
      {pins}
      <MenuLine />
      <MenuItem isDanger icon={<Icon name="trash" />} name="Delete" onAction={onDelete} />
    </>
  )
  return (
    <>
      <span role="status" className={styles.state}>
        {words === 'Saved' ? <VisuallyHidden elementType="span">{words}</VisuallyHidden> : words}
      </span>
      {beside}
      <MoreMenu>{items}</MoreMenu>
      {menuAt && (
        <ContextMenu label="More" at={menuAt} onClose={onMenuClose}>
          {items}
        </ContextMenu>
      )}
    </>
  )
}

/** Of an item that is only read there is nothing to say. That it is saved is seen at the bottom of the window alone. */
const stateWords = (writing: Writing) => {
  if (writing.error) {
    return 'Not saved'
  }
  if (writing.isSaving || isUnsaved(writing)) {
    return 'Saving'
  }
  return writing.isChanged ? 'Saved' : ''
}
