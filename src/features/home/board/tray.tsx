import type { FC, PointerEvent, RefObject } from 'react'
import { Button as PlainButton } from 'react-aria-components'

import { Button, Icon, type IconName } from '@components/controls'
import { alwaysStays, type PartId, partNames } from '@records/workspace'
import styles from './board.module.css'
import type { Drag } from './use-arranged'

interface TrayProps {
  readonly tray: RefObject<HTMLDivElement | null>
  /** The parts that are off the page. */
  readonly off: readonly PartId[]
  readonly drag?: Drag
  readonly onDown: (event: PointerEvent<HTMLElement>, id: PartId) => void
  readonly onPutBack: (id: PartId) => void
  readonly onReset: () => void
  readonly onDone: () => void
}

const icons: Readonly<Record<PartId, IconName>> = {
  begin: 'arrow',
  reminders: 'bell',
  workspaces: 'workspace',
  projects: 'project',
  needs: 'bell',
  continue: 'clock',
  activity: 'dots',
  finished: 'bars',
  sprints: 'curve',
  pins: 'pin'
}

/** What each part of a row gets, by how many share it. */
const shares = ['', 'half of the row', 'a third of the row']

const wordsFor = (off: readonly PartId[], drag?: Drag) => {
  if (drag?.isOverTray) {
    return alwaysStays(drag.id) ? `${partNames[drag.id]} always stays on Home` : 'Let go to take it off the page'
  }
  if (drag?.target) {
    const { sharing } = drag.target
    return sharing > 1 ? `Let go to give each of them ${shares[sharing - 1]}` : 'Let go to give it a row of its own'
  }
  return off.length > 0 ? 'Not on this page' : 'Drag a part here to take it off the page'
}

/** The bar at the bottom while the page is arranged. It holds what is not on the page. */
export const Tray: FC<TrayProps> = ({ tray, off, drag, onDown, onPutBack, onReset, onDone }) => (
  <div ref={tray} role="group" aria-label="Arrange this page" data-over={drag?.isOverTray} className={styles.tray}>
    <span className={styles.words}>{wordsFor(off, drag)}</span>
    {off.map((id) => (
      <span
        key={id}
        data-chip={id}
        data-held={drag?.id === id || undefined}
        className={styles.chip}
        onPointerDownCapture={(event) => onDown(event, id)}
      >
        <PlainButton aria-label={`Put ${partNames[id]} back on this page`} onPress={() => onPutBack(id)}>
          <Icon name={icons[id]} />
          {partNames[id]}
        </PlainButton>
      </span>
    ))}
    <span className={styles.ends}>
      <Button kind="quiet" onPress={onReset}>
        Reset
      </Button>
      <Button kind="primary" onPress={onDone}>
        Done
      </Button>
    </span>
  </div>
)
