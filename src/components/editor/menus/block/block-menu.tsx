import { type Command, Selection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import type { FC, RefObject } from 'react'
import { Menu, Popover } from 'react-aria-components'

import { Icon, MenuItem, MenuLine, menuStyles as styles } from '@components/controls'
import { duplicateBlock, moveBlock, removeBlock, turnInto } from '../../commands'
import { type Kind, kindsFor, type Level } from '../../kinds'
import { isTextLine, nodes, type Unit } from '../../schema'
import { focusText } from '../../view'
import { ShowAs } from '../show-as'
import { boxActions } from './box-actions'

export interface BlockMenuProps {
  readonly view: EditorView
  readonly level: Level
  readonly unit: Unit
  /** The handle that it opens at. */
  readonly triggerRef: RefObject<HTMLElement | null>
  readonly isOpen: boolean
  /** It closes, and the person goes on in the text where they were. */
  readonly onClose: () => void
  /** It closes, and what was done has put the cursor where it belongs. */
  readonly onHide: () => void
}

/** What can be done with a block: to make another kind of it, to change its look, and to move it. */
export const BlockMenu: FC<BlockMenuProps> = ({ view, level, unit, triggerRef, isOpen, onClose, onHide }) => {
  const { at, node } = unit
  const isWords = isTextLine(node.type) || (node.firstChild !== null && isTextLine(node.firstChild.type))
  const isTable = node.type === nodes.table
  const kinds = isWords ? kindsFor(level).filter(({ isOnlyNew }) => !isOnlyNew) : []
  const actions = boxActions(unit)
  const run = (command: Command) => {
    command(view.state, view.dispatch)
    onClose()
  }
  const makeInto = (id: Kind['id']) => {
    const { doc, tr } = view.state
    view.dispatch(tr.setSelection(Selection.near(doc.resolve(at + 1))))
    run(turnInto[id])
  }
  return (
    <Popover
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
      placement="bottom start"
      className={styles.popover}
    >
      <Menu aria-label="Block" autoFocus="first" className={styles.menu}>
        {kinds.map(({ id, name, icon }) => (
          <MenuItem key={id} icon={<Icon name={icon} />} name={name} onAction={() => makeInto(id)} />
        ))}
        {actions.map(({ name, icon, command }) => (
          <MenuItem
            key={name}
            icon={<Icon name={icon} />}
            name={name}
            onAction={() => {
              command(view.state, view.dispatch)
              onHide()
              focusText(view)
            }}
          />
        ))}
        {isTable && <ShowAs place={{ table: node, at }} run={run} />}
        {(isWords || actions.length > 0 || isTable) && <MenuLine />}
        <MenuItem icon={<Icon name="up" />} name="Move up" keysOf="moveBlockUp" onAction={() => run(moveBlock(-1))} />
        <MenuItem
          icon={<Icon name="down" />}
          name="Move down"
          keysOf="moveBlockDown"
          onAction={() => run(moveBlock(1))}
        />
        <MenuItem
          icon={<Icon name="copy" />}
          name="Duplicate"
          keysOf="duplicateBlock"
          onAction={() => {
            view.dispatch(duplicateBlock(view.state, unit))
            onClose()
          }}
        />
        <MenuItem
          isDanger
          icon={<Icon name="trash" />}
          name="Delete"
          onAction={() => {
            view.dispatch(removeBlock(view.state, unit))
            onClose()
          }}
        />
      </Menu>
    </Popover>
  )
}
