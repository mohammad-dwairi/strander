import type { FC } from 'react'

import { Icon } from '@components/controls'
import { KindIcon } from '@records/item'
import type { Listed } from './lists'

interface ListedIconProps {
  readonly what: Listed
}

export const ListedIcon: FC<ListedIconProps> = ({ what }) =>
  what === 'project' ? <Icon name="folder" /> : <KindIcon kind={what} />
