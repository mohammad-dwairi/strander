import type { FC } from 'react'

import { Icon, type IconName } from '@components/controls'
import type { Colour } from '@ipc/types/colour'
import { Mark } from '@records/project'
import styles from './project-picture.module.css'

/** What a project holds. */
const holds: readonly IconName[] = ['document', 'canvas', 'tracker', 'code']

export interface ProjectPictureProps {
  readonly name: string
  readonly description: string
  readonly colour: Colour
}

/** The strand of a new project, which leads to its card and on to what it will hold. */
export const ProjectPicture: FC<ProjectPictureProps> = ({ name, description, colour }) => (
  <>
    <svg viewBox="0 0 240 420" className={styles.strands}>
      <path d="M240 40H100a16 16 0 0 0-16 16V80" className={styles.other} />
      <path d="M240 26H56a18 18 0 0 0-18 18V324" />
      {holds.map((kind, row) => (
        <path key={kind} d={`M38 ${204 + row * 40}a12 12 0 0 0 12 12H60`} />
      ))}
    </svg>
    <div className={styles.card}>
      <div className={styles.head}>
        <Mark name={name} colour={colour} size={24} />
        <span data-empty={!name || undefined} className={styles.name}>
          {name || 'Your project'}
        </span>
      </div>
      <p className={styles.description}>{description || 'What it is about stands here.'}</p>
    </div>
    <div className={styles.rows}>
      {holds.map((kind) => (
        <span key={kind} data-kind={kind} className={styles.row}>
          <Icon name={kind} />
        </span>
      ))}
    </div>
  </>
)
