import type { FC, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import { Icon, IconButton } from '@components/controls'
import { alwaysStays, partNames, partWords, type PlacedPart, type Step } from '@records/workspace'
import styles from './board.module.css'
import { Ghost } from './ghost'
import type { PartView } from './part-view'

interface CellProps {
  readonly part: PlacedPart
  readonly view: PartView
  readonly isArranging: boolean
  /** Whether the pointer holds it. */
  readonly isHeld: boolean
  /** Whether it goes without its title, because what stands above it leads into it. */
  readonly isUntitled: boolean
  readonly onDown: (event: PointerEvent<HTMLElement>) => void
  /** Moves it with the keys. */
  readonly onStep: (step: Step) => void
  readonly onTakeOff: () => void
  readonly onMenu: (event: MouseEvent) => void
}

const steps: Readonly<Record<string, Step>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down'
}

/** A part of the page in its place. While the page is arranged, it is moved as a whole and nothing in it can be pressed. */
export const Cell: FC<CellProps> = ({
  part: { id, size },
  view: { draw, action, label },
  isArranging,
  isHeld,
  isUntitled,
  onDown,
  onStep,
  onTakeOff,
  onMenu
}) => {
  const name = partNames[id]
  const step = (event: KeyboardEvent) => {
    const to = steps[event.key]
    if (to) {
      event.preventDefault()
      onStep(to)
    }
  }
  const content: ReactNode = draw ? (
    draw(size)
  ) : (
    <>
      <Ghost part={id} />
      <p className={styles.nothing}>{partWords[id]}</p>
    </>
  )
  return (
    <section
      aria-label={label ?? name}
      data-part={id}
      data-size={size}
      data-held={isHeld || undefined}
      className={styles.cell}
      onPointerDownCapture={(event) => {
        if (isArranging && !(event.target as Element).closest('[data-choices]')) {
          onDown(event)
        }
      }}
      onContextMenu={(event) => {
        if (!event.defaultPrevented) {
          onMenu(event)
        }
      }}
    >
      <div className={styles.lifted}>
        {!isUntitled && (
          <header className={styles.header}>
            {isArranging && (
              <Button aria-label={`Move ${name} with the arrow keys`} className={styles.grip} onKeyDown={step}>
                <Icon name="grip" />
              </Button>
            )}
            <h2>{name}</h2>
            {!isArranging && action?.(size)}
            {isArranging && !alwaysStays(id) && (
              <span data-choices className={styles.choices}>
                <IconButton icon="minus" label={`Take ${name} off this page`} onPress={onTakeOff} />
              </span>
            )}
          </header>
        )}
        <div inert={isArranging} data-outline={!draw || undefined} className={styles.content}>
          {content}
        </div>
      </div>
    </section>
  )
}
