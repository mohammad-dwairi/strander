import { useRef } from 'react'
import { DropIndicator, type DropTarget, useDragAndDrop } from 'react-aria-components'

import { nameOf } from '@records/codebase'
import { canMoveInto, entryAt, type EntryOnMac, linkedEntryType } from '@records/linked-folder'
import styles from './folder-panel.module.css'

/** Drags files and folders into another folder, of the same linked folder or of another one. */
export const useEntryDrag = (
  isFolder: (path: string) => boolean,
  isRoot: (path: string) => boolean,
  onMove: (entries: readonly EntryOnMac[], into: EntryOnMac) => void
) => {
  // What is dragged is known here alone, so nothing that a drag says of itself is ever taken for a way.
  const dragged = useRef<readonly EntryOnMac[]>([])

  /** The folder that a drop goes into, or nothing where it cannot go. */
  const folderAt = (target: DropTarget) => {
    if (target.type === 'root' || target.dropPosition !== 'on') {
      return
    }
    const path = String(target.key)
    const into = entryAt(path)
    return isFolder(path) && dragged.current.length > 0 && canMoveInto(dragged.current, into) ? into : undefined
  }

  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => {
      const paths = [...keys].map(String).filter((path) => !isRoot(path))
      dragged.current = paths.map(entryAt)
      return paths.map((path) => ({ [linkedEntryType]: nameOf(path) }))
    },
    renderDragPreview: (items) => (
      <div className={styles.preview}>{items.length === 1 ? items[0][linkedEntryType] : `${items.length} items`}</div>
    ),
    renderDropIndicator: (target) => <DropIndicator target={target} className={styles.line} />,
    acceptedDragTypes: [linkedEntryType],
    getDropOperation: (target) => (folderAt(target) ? 'move' : 'cancel'),
    onMove: ({ target }) => {
      const into = folderAt(target)
      if (into) {
        onMove(dragged.current, into)
      }
    },
    onDragEnd: () => {
      dragged.current = []
    }
  })
  return dragAndDropHooks
}
