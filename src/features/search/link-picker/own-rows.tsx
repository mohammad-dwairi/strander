import { Icon } from '@components/controls'
import type { Row } from './row'

/** An address of the web that was typed. */
export const webRow = (address: string): Row => ({
  id: 'web',
  name: address,
  words: address,
  note: 'Web address',
  icon: <Icon name="link" />,
  href: address
})

/** What takes the link away that is there. */
export const noLinkRow: Row = {
  id: 'none',
  name: 'Remove the link',
  words: '',
  icon: <Icon name="link-off" />,
  href: ''
}
