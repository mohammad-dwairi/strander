import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, Menu, MenuItem } from '@components/controls'
import { type LaneKind, laneWords } from '@records/tracker'
import styles from './tracker-page.module.css'

export interface SwimlanesProps {
  readonly lanes: LaneKind
  readonly onLanes: (lanes: LaneKind) => void
}

/** What the lanes of the board stand for. */
export const Swimlanes: FC<SwimlanesProps> = ({ lanes, onLanes }) => (
  <Menu
    label="Swimlanes"
    trigger={
      <Button aria-label={`Swimlanes: ${laneWords[lanes]}`} className={styles.lanes}>
        <Icon name="lanes" />
        <span className={styles.lanesName}>Swimlanes:</span>
        {laneWords[lanes]}
        <Icon name="chevron-down" />
      </Button>
    }
  >
    {(Object.keys(laneWords) as LaneKind[]).map((one) => (
      <MenuItem key={one} name={laneWords[one]} isCurrent={one === lanes} onAction={() => onLanes(one)} />
    ))}
  </Menu>
)
