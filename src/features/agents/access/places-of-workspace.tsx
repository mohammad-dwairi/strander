import type { FC } from 'react'

import { CheckRow, Icon } from '@components/controls'
import type { AiAccess } from '@ipc/types/ai-access'
import type { PlaceToOpen } from '@ipc/types/place-to-open'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { isOpenToAi } from '@records/ai-access'
import { Strand } from '@records/project'
import styles from './access.module.css'

interface PlacesOfWorkspaceProps {
  readonly workspace: Workspace
  readonly projects: readonly Project[]
  readonly access: AiAccess
  /** What the person looks for, in small letters. */
  readonly words: string
  /** The project on screen. */
  readonly openId?: string
  readonly onOpen: (places: PlaceToOpen[], isOpen: boolean) => void
}

/** The projects of a workspace, after a box that sets all that is in it. */
export const PlacesOfWorkspace: FC<PlacesOfWorkspaceProps> = ({
  workspace: { id: workspaceId, name, isPersonal },
  projects,
  access,
  words,
  openId,
  onOpen
}) => {
  const own = access.places.filter((place) => place.workspaceId === workspaceId)
  const count = own.filter(({ isOpen }) => isOpen).length
  const found = projects.filter(({ details }) => details.name.toLowerCase().includes(words))
  if (words && found.length === 0) {
    return null
  }
  return (
    <section aria-label={name} className={styles.group}>
      {words ? (
        <h3 className={styles.workspace}>{name}</h3>
      ) : (
        <CheckRow
          label={`Everything in ${name}`}
          isSelected={count === own.length}
          isIndeterminate={count > 0 && count < own.length}
          onChange={() =>
            onOpen(
              own.map(({ workspaceId, projectId }) => ({ workspaceId, projectId })),
              count < own.length
            )
          }
        >
          <span className={`${styles.workspace} ${styles.name}`}>{name}</span>
          {isPersonal && <span className={styles.hint}>Only yours, so new projects start closed</span>}
        </CheckRow>
      )}
      <ul>
        {found.map(({ id, colour, details }) => (
          <li key={id} className={styles.place} data-open-now={id === openId || undefined}>
            <CheckRow
              label={details.name}
              isSelected={isOpenToAi(access, workspaceId, id)}
              onChange={(isOpen) => onOpen([{ workspaceId, projectId: id }], isOpen)}
            >
              <span className={styles.sign}>
                <Strand colour={colour} />
              </span>
              <span className={styles.name}>{details.name}</span>
              {id === openId && <span className={styles.hint}>Open now</span>}
            </CheckRow>
          </li>
        ))}
        {!words && (
          <li className={styles.place}>
            <CheckRow
              isSelected={isOpenToAi(access, workspaceId, null)}
              onChange={(isOpen) => onOpen([{ workspaceId, projectId: null }], isOpen)}
            >
              <span className={styles.sign}>
                <Icon name={isPersonal ? 'scratch' : 'note'} />
              </span>
              <span className={styles.name}>
                {isPersonal ? 'Scratches, reminders, and the rest' : `What belongs to all of ${name}`}
              </span>
            </CheckRow>
          </li>
        )}
      </ul>
    </section>
  )
}
