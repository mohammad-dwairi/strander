import type { FC } from 'react'

import { Icon } from '@components/controls'
import { KindIcon } from '@records/item'
import type { AllWhat } from './lists'

interface ListedIconProps {
  readonly what: AllWhat
}

export const ListedIcon: FC<ListedIconProps> = ({ what }) =>
  what === 'project' || what === 'item' ? <Icon name="folder" /> : <KindIcon kind={what} />
