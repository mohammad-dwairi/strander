import { type FC, useEffect } from 'react'
import { Button as Corner, Dialog, DialogTrigger, Popover } from 'react-aria-components'

import { Button, menuStyles } from '@components/controls'
import type { Point, ShownChange } from '../editor'
import { CodePreview } from '../preview'
import styles from './change-popover.module.css'

export interface ChangePopoverProps {
  /** The name of the file, which tells the language. */
  readonly name: string
  readonly change: ShownChange
  readonly at: Point
  readonly onShowDiff: () => void
  readonly onClose: () => void
}

/** What stood in the place of changed lines, below them, and what puts it back. */
export const ChangePopover: FC<ChangePopoverProps> = ({
  name,
  change: { kind, before, rollBack, onShown },
  at,
  onShowDiff,
  onClose
}) => {
  useEffect(() => {
    onShown(true)
    return () => onShown(false)
  }, [onShown])
  return (
    <DialogTrigger isOpen onOpenChange={onClose}>
      <Corner excludeFromTabOrder aria-label="Change" className={menuStyles.corner} style={{ left: at.x, top: at.y }} />
      <Popover className={menuStyles.popover} placement="bottom start" offset={2}>
        <Dialog aria-label="Change" className={styles.change}>
          <div className={styles.tools}>
            <span className={styles.words}>{kind === 'added' ? 'Not in HEAD' : 'HEAD'}</span>
            <Button
              kind="quiet"
              icon="diff"
              onPress={() => {
                onClose()
                onShowDiff()
              }}
            >
              Show diff
            </Button>
            {rollBack && (
              <Button
                kind="quiet"
                icon="rollback"
                onPress={() => {
                  onClose()
                  rollBack()
                }}
              >
                Rollback
              </Button>
            )}
          </div>
          {kind !== 'added' && (
            <div className={styles.before}>
              <CodePreview name={name} text={before} />
            </div>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
