import type { FC } from 'react'

import { noteOfAddress, webAddress } from '@components/links'
import styles from '../markdown.module.css'
import type { LinkProps } from './pressed-link'

export interface AddressProps extends LinkProps {
  readonly to?: string
}

/**
 * The words of a link, and the web address it leads to when they do not say it. Nothing here can be pressed: that is for
 * `WebLink`, in the text of an item and in one of GitHub.
 */
export const Address: FC<AddressProps> = ({ to, words, children }) => {
  const address = webAddress(to)
  const note = address && noteOfAddress(words, address)
  return (
    <>
      {children}
      {note && <span className={styles.address}>{note}</span>}
    </>
  )
}
