import { type FC, useState } from 'react'
import { Button as AriaButton, DropIndicator, GridList, GridListItem, useDragAndDrop } from 'react-aria-components'

import { Dialog, Icon, IconButton } from '@components/controls'
import { nameOfFile } from '@components/links'
import type { TourStep } from '@ipc/types/tour-step'
import { isWordless } from './edits'
import styles from './step-order.module.css'

export interface StepOrderProps {
  readonly steps: readonly TourStep[]
  readonly canAdd: boolean
  readonly onGo: (step: number) => void
  readonly onAdd: () => void
  readonly onDelete: (step: number) => void
  /** Puts a step before the one that has the other number now, or last for one more than there are. */
  readonly onMove: (step: number, before: number) => void
}

/** What a step has beside its title: its file, or that somebody has still to write it. */
const noteOf = (step: TourStep) => {
  if (isWordless(step)) {
    return step.code ? `${nameOfFile(step.code.file)} · No words yet` : 'No words yet'
  }
  return step.code && nameOfFile(step.code.file)
}

const nameOf = ({ title }: TourStep) => title.trim() || 'A step without a name yet'

/** The steps of a tour in their order, which the person changes here by dragging them or with the keys. */
export const StepOrder: FC<StepOrderProps> = ({ steps, canAdd, onGo, onAdd, onDelete, onMove }) => {
  const [asked, setAsked] = useState<number>()
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': nameOf(steps[Number(key) - 1]) })),
    renderDropIndicator: (target) => <DropIndicator target={target} className={styles.line} />,
    onReorder: ({ keys, target: { key, dropPosition } }) => {
      const [moved] = [...keys].map(Number)
      const before = Number(key) + (dropPosition === 'after' ? 1 : 0)
      if (before !== moved && before !== moved + 1) {
        onMove(moved, before)
      }
    }
  })
  const remove = (step: number) => (isWordless(steps[step - 1]) ? onDelete(step) : setAsked(step))
  return (
    <div className={styles.order}>
      <GridList
        aria-label="All steps"
        dragAndDropHooks={dragAndDropHooks}
        onAction={(key) => onGo(Number(key))}
        className={styles.list}
      >
        {steps.map((step, at) => {
          const name = nameOf(step)
          return (
            <GridListItem key={at + 1} id={at + 1} textValue={name} className={styles.step}>
              <span aria-hidden className={styles.number}>
                {at + 1}
              </span>
              <span data-unnamed={!step.title.trim() || undefined} className={styles.name}>
                {name}
              </span>
              <span className={styles.note}>{noteOf(step)}</span>
              <span className={styles.actions}>
                <IconButton icon="trash" label="Delete the step" of={name} onPress={() => remove(at + 1)} />
                <AriaButton slot="drag" aria-label={`Drag ${name}`} className={styles.grip}>
                  <Icon name="grip" />
                </AriaButton>
              </span>
            </GridListItem>
          )
        })}
      </GridList>
      {canAdd && (
        <button type="button" className={styles.add} onClick={onAdd}>
          <Icon name="plus" />
          Add a step
        </button>
      )}
      {asked !== undefined && steps[asked - 1] && (
        <Dialog
          title={`Delete “${nameOf(steps[asked - 1])}”?`}
          action="Delete step"
          kind="danger"
          onSubmit={() => {
            setAsked(undefined)
            onDelete(asked)
          }}
          onClose={() => setAsked(undefined)}
        >
          <p>The step goes with its text. The code stays as it is. This can’t be undone.</p>
        </Dialog>
      )}
    </div>
  )
}
