import type { FC } from 'react'
import { Separator } from 'react-aria-components'

import styles from './menu.module.css'

/** A line between two groups of items. */
export const MenuLine: FC = () => <Separator className={styles.separator} />
