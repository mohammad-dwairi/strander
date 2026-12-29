import type { FC } from 'react'

import type { Destination } from '@ipc/types/destination'
import type { ItemsOfPlace } from '@ipc/types/items-of-place'
import type { Workspace } from '@ipc/types/workspace'
import styles from './move-to.module.css'

interface ConsequencesProps {
  readonly from: ItemsOfPlace
  readonly to: Destination
  readonly left?: Workspace
  readonly entered?: Workspace
}

/** What is not the same once it is in another project or workspace. */
export const Consequences: FC<ConsequencesProps> = ({ from, to, left, entered }) => {
  if (!left || !entered) {
    return null
  }
  if (left.id === entered.id && from.projectId === to.projectId) {
    return null
  }
  return (
    <p className={styles.note}>
      {left.id !== entered.id &&
        (entered.isPersonal
          ? `It leaves ${left.name} and is only yours then. AI apps see it there only if you let them use Personal. `
          : `It leaves ${left.name} and belongs to ${entered.name} then. ${
              left.isPersonal ? 'The AI apps you allowed can see it there. ' : ''
            }`)}
      Its links to what stays behind are removed.
    </p>
  )
}
