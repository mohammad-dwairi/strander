import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { ActivityOfPlace } from '@ipc/types/activity-of-place'
import { KindIcon } from '@records/item'
import { KindMark, TrackerIcon } from '@records/tracker'

interface PlaceIconProps {
  readonly place: ActivityOfPlace
}

/** The icon of what something was done in. */
export const PlaceIcon: FC<PlaceIconProps> = ({ place }) => {
  switch (place.in) {
    case 'item':
      return <KindIcon kind={place.kind} />
    case 'ticket':
      return <KindMark kind={place.kind} />
    case 'tracker':
      return <TrackerIcon />
    case 'reminder':
      return <Icon name="bell" />
    case 'pull-request':
      return <Icon name="pull-request" />
    case 'pinnednote':
      return <Icon name="note" />
    case 'question':
      return <Icon name="question" />
    case 'workspace':
      return <Icon name="workspace" />
    default:
      return <Icon name="folder" />
  }
}
