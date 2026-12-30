import type { EditorState } from 'prosemirror-state'
import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, Menu, MenuItem } from '@components/controls'
import { kindAt } from '../commands'
import styles from '../editor.module.css'
import { type Kind, kindsFor, type Level } from '../kinds'
import { isTextLine } from '../schema'

interface TurnMenuProps {
  readonly state: EditorState
  readonly level: Level
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  readonly onChoose: (id: Kind['id']) => void
}

/** Says which kind of block the words are in, and makes another kind of it. A cell of a table or a name stays one. */
export const TurnMenu: FC<TurnMenuProps> = ({ state, level, isOpen, onOpenChange, onChoose }) => {
  if (!isTextLine(state.selection.$from.parent.type)) {
    return null
  }
  const kinds = kindsFor(level).filter(({ isOnlyNew }) => !isOnlyNew)
  const now = kindAt(state)
  const name = kinds.find(({ id }) => id === now)?.name ?? 'Text'
  return (
    <>
      <span aria-hidden className={styles.rule} />
      <Menu
        label="Turn into"
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        trigger={
          <Button aria-label={`Turn into, now ${name}`} preventFocusOnPress className={styles.turn}>
            {name}
            <Icon name="chevron-down" />
          </Button>
        }
      >
        {kinds.map(({ id, name, icon }) => (
          <MenuItem
            key={id}
            icon={<Icon name={icon} />}
            name={name}
            isCurrent={id === now}
            onAction={() => onChoose(id)}
          />
        ))}
      </Menu>
    </>
  )
}
