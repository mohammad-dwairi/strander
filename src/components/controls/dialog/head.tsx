import type { FC } from 'react'
import { Heading } from 'react-aria-components'

import { Icon } from '../icon'
import type { DialogProps } from './dialog'
import styles from './dialog.module.css'

/** The title of a dialog, with what it is about. */
export const Head: FC<Pick<DialogProps, 'title' | 'mark' | 'sign' | 'end' | 'about'>> = ({
  title,
  mark,
  sign,
  end,
  about
}) => (
  <div data-signed={!!sign || undefined}>
    {sign && (
      <span data-of={sign.of} className={styles.sign}>
        <Icon name={sign.icon} />
      </span>
    )}
    <div className={styles.head}>
      {mark}
      <Heading slot="title" className={styles.title}>
        {title}
      </Heading>
      {end && <div className={styles.end}>{end}</div>}
    </div>
    {about && <p className={styles.about}>{about}</p>}
  </div>
)
