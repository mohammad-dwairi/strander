import type { FC, ReactNode } from 'react'

import { webAddress } from '@components/links'
import styles from '../markdown.module.css'

interface AddressProps {
  to?: string
  children: ReactNode
}

/**
 * The words of a link, and the web address it leads to when they do not say it. The page cannot open an address, so
 * nothing here can be pressed.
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
