import type { FC } from 'react'
import { Heading } from 'react-aria-components'

import type { DialogProps } from './dialog'
import styles from './dialog.module.css'

/** The title of a dialog, with what it is about. */
export const Head: FC<Pick<DialogProps, 'title' | 'mark' | 'end' | 'about'>> = ({ title, mark, end, about }) => (
  <>
    <div className={styles.head}>
      {mark}
      <Heading slot="title" className={styles.title}>
        {title}
      </Heading>
      {end && <div className={styles.end}>{end}</div>}
    </div>
    {about && <p className={styles.about}>{about}</p>}
  </>
)
