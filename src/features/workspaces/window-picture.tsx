import type { FC } from 'react'

import { Icon } from '@components/controls'
import { Mark } from '@records/project'
import styles from './window-picture.module.css'

export interface WindowPictureProps {
  readonly name: string
  readonly initials: string | null
}

/** The window of a workspace, in front of that of Home, with the strands of the projects in it. */
export const WindowPicture: FC<WindowPictureProps> = ({ name, initials }) => (
  <>
    <div className={styles.home}>
      <Icon name="home" />
      Home
    </div>
    <div className={styles.window}>
      <div className={styles.bar}>
        <span className={styles.buttons} />
        <span className={styles.tray}>{name || 'Your workspace'}</span>
      </div>
      <div className={styles.page}>
        <div className={styles.name}>
          <Mark name={name} initials={initials} size={24} />
          <span>{name || 'Your workspace'}</span>
        </div>
        <svg viewBox="0 0 336 70" className={styles.strands}>
          <path d="M336 6H36a12 12 0 0 0-12 12V70" />
          <path d="M336 14H142a12 12 0 0 0-12 12V70" />
          <path d="M336 22H248a12 12 0 0 0-12 12V70" />
        </svg>
      </div>
    </div>
  </>
)
