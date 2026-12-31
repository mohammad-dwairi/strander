import { type FC, use } from 'react'

import { LiveContext, noteOfWeb, webAddress } from '@components/links'
import { Address, type AddressProps } from './address'
import { PressedLink } from './pressed-link'

/** A link in a text. In that of an item it opens the browser when the person presses it, and says only the site. */
export const WebLink: FC<AddressProps> = ({ to, words, children }) => {
  const openWeb = use(LiveContext)?.openWeb
  const address = webAddress(to)
  if (!openWeb || !address) {
    return (
      <Address to={to} words={words}>
        {children}
      </Address>
    )
  }
  return (
    <PressedLink name={`${address} in your browser`} note={noteOfWeb(words, address)} onOpen={() => openWeb(address)}>
      {children}
    </PressedLink>
  )
}
