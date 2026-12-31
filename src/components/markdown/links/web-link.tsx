import { type FC, use } from 'react'

import { LiveContext, noteOfWeb, OpenWebContext, webAddress } from '@components/links'
import { Address, type AddressProps } from './address'
import { PressedLink } from './pressed-link'

interface WebLinkProps extends AddressProps {
  /** Whether an image or something else that can take a press is in it. The site after it is what is pressed then. */
  readonly isMore: boolean
}

/**
 * A link in a text. In that of an item and in one of GitHub it opens the browser when the person presses it, and always
 * says the site, so that no words hide where it leads.
 */
export const WebLink: FC<WebLinkProps> = ({ to, words, isMore, children }) => {
  const ofItem = use(LiveContext)?.openWeb
  const openWeb = use(OpenWebContext) ?? ofItem
  const address = webAddress(to)
  if (!openWeb || !address) {
    return (
      <Address to={to} words={words}>
        {children}
      </Address>
    )
  }
  const link = { name: `${address} in your browser`, onOpen: () => openWeb(address) }
  return isMore ? (
    <>
      {children}{' '}
      <PressedLink {...link} note="">
        {noteOfWeb('', address).trim()}
      </PressedLink>
    </>
  ) : (
    <PressedLink {...link} note={noteOfWeb(words, address)}>
      {children}
    </PressedLink>
  )
}
