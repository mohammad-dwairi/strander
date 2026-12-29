import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { ItemKind } from '@ipc/types/item-kind'
import styles from './kind-icon.module.css'

interface KindIconProps {
  readonly kind: ItemKind
}

export const KindIcon: FC<KindIconProps> = ({ kind }) => (
  <span data-kind={kind} className={styles.icon}>
    <Icon name={kind} />
  </span>
)
