import type { FC, ReactNode } from 'react'

import { Button } from '@components/controls'
import styles from './page-tab.module.css'

interface PageLineProps {
  readonly icon: ReactNode
  readonly title: string
  /** What else there is to say. All of it is in a tooltip where the window is narrow. */
  readonly about?: string
  /** Whether it failed, which is read out at once. */
  readonly isFailed?: boolean
  readonly action: { readonly name: string; readonly kind?: 'primary'; readonly onPress: () => void }
}

/** The line above a page of HTML, which says what is there and has one button. */
export const PageLine: FC<PageLineProps> = ({ icon, title, about, isFailed, action: { name, ...action } }) => (
  <div className={styles.line}>
    <p role={isFailed ? 'alert' : 'status'} data-failed={isFailed || undefined} className={styles.said}>
      {icon}
      <span className={styles.title}>{title}</span>
      {about && (
        <span title={about} className={styles.about}>
          {about}
        </span>
      )}
    </p>
    <Button {...action}>{name}</Button>
  </div>
)
