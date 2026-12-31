import { createContext, type ReactNode } from 'react'

import type { Progress } from '@components/phases'
import { fileOf } from './file-links'
import { recordAt } from './record-links'
import { webAddress } from './web-address'

/** A link that stands alone in its paragraph, and is drawn as what it leads to. */
export interface LivePart {
  readonly href: string
  readonly words: string
  /** How a link of the web is drawn, which its address cannot say. One of Strander has none. */
  readonly as?: WebForm | null
}

export interface LiveControls {
  /** Gives the link another address, which says what is shown of the same thing. One of the web gets a form in its place. */
  readonly onChange: (href: string, form?: Form) => void
  /** Lets the person choose something else to link to. */
  readonly onReplace: () => void
}

/** What a live part is, for somebody who decides whether others get it. */
export interface Told {
  readonly icon: ReactNode
  /** How much of it is shown. */
  readonly about: ReactNode
}

/** What a text can show as it is now, and open. Only who draws an item gives it. */
export interface Live {
  /** What the records are called by now that were asked about, by the addresses of the links, and null for one that is gone. */
  readonly names: ReadonlyMap<string, string | null>
  /** Has the records of these addresses looked up from now on. */
  readonly ask: (hrefs: readonly string[]) => void
  /** Shows the record of an address. */
  readonly open: (href: string) => void
  /** Opens an address of the web in the person's browser. Nothing where nobody can press a link, as in a copy. */
  readonly openWeb?: (address: string) => void
  /** Draws what a link leads to, with what the person can do with it where it is written. */
  readonly draw: (part: LivePart, controls?: LiveControls) => ReactNode
  /** Tells what a link leads to, once that is known. */
  readonly tell?: (href: string) => Told | undefined
  /** Draws something out of how far the work is that some addresses lead to, for those that lead to work. */
  readonly follow: (hrefs: readonly string[], draw: (progress: ReadonlyMap<string, Progress>) => ReactNode) => ReactNode
  /** Lets the person choose what to link to, or gives nothing. It gets the address that the link has now. */
  readonly choose: (href?: string) => Promise<ChosenLink | undefined>
}

/** What a person chose to link to, with the words for it. The address is empty to take the link away. */
export type ChosenLink = Pick<LivePart, 'href' | 'words'>

/** Whether a link leads to something of Strander, which can be shown as it is now. */
export const isOwn = (href?: string) => recordAt(href) !== undefined || fileOf(href) !== undefined

/** How a link that stands alone is drawn: as all that is shown of what it leads to, as its name in a card, or as a link. */
export type Form = 'whole' | 'card' | 'link'

/** The form of a link of the web that is told beside it. Without it, it is a link. */
export type WebForm = Extract<Form, 'card'>

const AS = /([?&])as=(card|link)(?:&|(?=#|$))/

/** What an address says of it, as `?as=card`. Without that, all of it is shown. */
export const formOf = (href: string) => (AS.exec(href)?.[2] ?? 'whole') as Form

/** Whether a link is drawn as what it leads to when it stands alone. A person can say that it stays a link. */
export const isLive = (href = '') => isOwn(href) && formOf(href) !== 'link'

/** Whether a link is drawn as what it leads to, also one of the web, which needs a form for it. */
export const isPart = ({ href, as }: Pick<LivePart, 'href' | 'as'>) => isLive(href) || (!!as && !!webAddress(href))

/** The address of a link that is drawn in a form when it stands alone. Any that does not lead to Strander stays as it is. */
export const shownAs = (href: string, form: Form) => {
  if (!isOwn(href)) {
    return href
  }
  const [, way, part] = /^([^#]*)(.*)$/s.exec(href.replace(AS, '$1').replace(/[?&](?=#|$)/, ''))!
  if (form === 'whole') {
    return `${way}${part}`
  }
  return `${way}${way.includes('?') ? '&' : '?'}as=${form}${part}`
}

/** Nothing for a text whose links lead nowhere, such as one that somebody else wrote. */
export const LiveContext = createContext<Live | undefined>(undefined)

/**
 * Opens an address of the web in the person's browser, for a text that has no other links to follow, such as one of
 * GitHub. Nothing of Strander can be opened from such a text.
 */
export const OpenWebContext = createContext<Live['openWeb']>(undefined)
