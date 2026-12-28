import type { FC, ReactNode } from 'react'
import { Header, MenuSection as AriaMenuSection } from 'react-aria-components'

import styles from './menu.module.css'

interface MenuSectionProps {
  readonly title: string
  readonly children: ReactNode
}

/** Items that belong together, under a heading that says what they are. */
export const MenuSection: FC<MenuSectionProps> = ({ title, children }) => (
  <AriaMenuSection>
    <Header className={styles.heading}>{title}</Header>
    {children}
  </AriaMenuSection>
)
