import { type FC, use } from 'react'

import { LiveContext, noteOfWeb, webAddress } from '@components/links'
import styles from '../markdown.module.css'
import { Address, type AddressProps } from './address'

/** A link in a text. In that of an item it opens the browser when the person presses it, and says only the site. */
export const WebLink: FC<AddressProps> = ({ to, children }) => {
  const openWeb = use(LiveContext)?.openWeb
  const address = webAddress(to)
  if (!openWeb || !address) {
    return <Address to={to}>{children}</Address>
  }
  return (
    <>
      <button
        type="button"
        title={`Open ${address} in your browser`}
        className={styles.file}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={() => openWeb(address)}
      >
        {children}
      </button>
      <span className={styles.address}>{noteOfWeb(typeof children === 'string' ? children : '', address)}</span>
    </>
  )
}
