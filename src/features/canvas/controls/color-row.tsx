import { type FC, type RefObject, useState } from 'react'
import { Dialog, DialogTrigger, ListBox, ListBoxItem, Popover } from 'react-aria-components'

import { IconButton } from '@components/controls'
import { colour, colourOf, colours } from '@records/canvas'
import type { BoardActions } from '../menu'
import styles from './controls.module.css'

const NONE = 'none'

interface ColorRowProps {
  readonly on: BoardActions
  /** What the row stands below. */
  readonly bar: RefObject<HTMLElement | null>
}

/** The colors as a row of dots below the bar of what is selected, which one press on a dot gives to all of it. */
export const ColorRow: FC<ColorRowProps> = ({ on: { canvas, selected, onChange }, bar }) => {
  const [isOpen, setOpen] = useState(false)
  const now = colourOf(canvas, selected)
  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setOpen}>
      <IconButton icon="palette" label="Color" />
      <Popover triggerRef={bar} placement="bottom start" offset={8} className={`${styles.bar} ${styles.colors}`}>
        <Dialog aria-label="Color">
          <ListBox
            aria-label="Colors"
            orientation="horizontal"
            selectionMode="single"
            selectedKeys={now === undefined ? [] : [now ?? NONE]}
            autoFocus
            onSelectionChange={(keys) => {
              // Nothing is left of them after a press on the one that it has already.
              const [chosen] = keys
              if (chosen !== undefined) {
                onChange(colour(canvas, selected, colours.find(({ id }) => id === chosen)?.id ?? null))
              }
              setOpen(false)
            }}
          >
            {[{ id: null, name: 'None' }, ...colours].map(({ id, name }) => (
              <ListBoxItem key={name} id={id ?? NONE} textValue={name} aria-label={name} className={styles.color}>
                <span data-colour={id ?? undefined} className={styles.swatch} />
              </ListBoxItem>
            ))}
          </ListBox>
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
