import type { FC } from 'react'

import type { Project } from '@ipc/types/project'
import { Mark } from '@records/project'
import styles from '../live.module.css'
import { Part, type PartProps } from '../part'

interface LiveProjectProps extends Omit<PartProps, 'icon' | 'knot' | 'children' | 'choices'> {
  /** Nothing until it is read. */
  readonly project?: Project
}

/** A project in a document, with what it is for. */
export const LiveProject: FC<LiveProjectProps> = ({ project, ...part }) => {
  const { colour, details } = project ?? {}
  return (
    <Part
      {...part}
      knot={`mark-${colour ?? 'workspace'}`}
      icon={<Mark name={details?.name ?? part.title} colour={colour} size="small" />}
    >
      {details?.description && <p className={styles.words}>{details.description}</p>}
    </Part>
  )
}
