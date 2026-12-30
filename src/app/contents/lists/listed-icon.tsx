import type { FC } from 'react'

import { Icon } from '@components/controls'
import { KindIcon } from '@records/item'
import type { AllWhat } from './lists'

interface ListedIconProps {
  readonly what: AllWhat
}

export const ListedIcon: FC<ListedIconProps> = ({ what }) => {
  if (what === 'item') {
    return <Icon name="folder" />
  }
  return what === 'project' ? <Icon name="project" /> : <KindIcon kind={what} />
}
