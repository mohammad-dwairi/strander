import type { FC, ReactNode } from 'react'

import { webAddress } from '@components/links'
import styles from '../markdown.module.css'

export interface AddressProps {
  to?: string
  children: ReactNode
}

/**
 * The words of a link, and the web address it leads to when they do not say it. Nothing here can be pressed: that is for
 * `WebLink`, in the text of an item.
 */
export const Address: FC<AddressProps> = ({ to, children }) => {
  const address = webAddress(to)
  const says = typeof children === 'string' && [children, `${children}/`].includes(to!)
  return (
    <>
      {children}
      {address && !says && <span className={styles.address}> ({address})</span>}
    </>
  )
}
