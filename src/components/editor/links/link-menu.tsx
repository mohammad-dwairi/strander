import type { FC, ReactNode } from 'react'

import { copyLink } from '@components/clipboard'
import { ContextMenu, Icon, MenuItem, MenuLine, MenuSection } from '@components/controls'
import { type Form, formOf, recordAt, shownAs, webAddress } from '@components/links'

export interface LinkMenuProps {
  /** Where its corner is, in the window. */
  readonly at: { readonly x: number; readonly y: number }
  /** Where the link leads to, as it is written. */
  readonly href: string
  /** What it says. */
  readonly words: string
  /** What a link of the web is shown as now, which its address does not say. */
  readonly as?: Form
  /** Whether other words stand around the link, which stays there then: what it leads to is shown below them. */
  readonly isInText?: boolean
  /** Nothing while it leads nowhere. */
  readonly onOpen?: () => void
  /** Nothing where only a link can be. */
  readonly onShow?: (form: Form) => void
  /** Asks for something else to link to. */
  readonly onReplace: () => void
  readonly onClose: () => void
  /** What else can be chosen of what is shown, as a section. */
  readonly children?: ReactNode
}

const forms = [
  { form: 'whole', name: 'Preview', icon: 'page' },
  { form: 'card', name: 'Compact card', icon: 'card' },
  { form: 'link', name: 'Link', icon: 'text' }
] as const

/** What can be done with a link: to open it, and how it is shown in the text. */
export const LinkMenu: FC<LinkMenuProps> = ({
  at,
  href,
  words,
  as = 'link',
  isInText = false,
  onOpen,
  onShow,
  onReplace,
  onClose,
  children
}) => {
  // There is no more of a ticket to see than its card.
  const isOfTicket = recordAt(href)?.kind === 'ticket'
  const isWeb = webAddress(href) !== undefined
  const hasPreview = !isOfTicket && !isWeb
  const offered = forms.filter(({ form }) => !(isInText && form === 'link') && (hasPreview || form !== 'whole'))
  const now = isWeb ? as : formOf(href)
  const form = isOfTicket && now === 'whole' ? 'card' : now
  return (
    <ContextMenu label="Link options" at={at} onClose={onClose}>
      <MenuItem
        icon={<Icon name="open" />}
        name={isWeb ? 'Open in browser' : 'Open'}
        isDisabled={!onOpen}
        onAction={onOpen}
      />
      <MenuItem icon={<Icon name="pencil" />} name="Change…" onAction={onReplace} />
      <MenuItem icon={<Icon name="copy" />} name="Copy link" onAction={() => copyLink(words, shownAs(href, 'whole'))} />
      {onShow && (
        <>
          <MenuLine />
          <MenuSection title={isInText ? 'Show below as' : 'Show as'}>
            {offered.map(({ form: one, name, icon }) => (
              <MenuItem
                key={one}
                icon={<Icon name={icon} />}
                name={name}
                isCurrent={!isInText && one === form}
                onAction={() => onShow(one)}
              />
            ))}
          </MenuSection>
        </>
      )}
      {children}
    </ContextMenu>
  )
}
