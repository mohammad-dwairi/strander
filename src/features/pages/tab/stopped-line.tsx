import { type FC, useState } from 'react'

import { Icon } from '@components/controls'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useActivity } from '@records/activity'
import { sentenceMoment } from '@records/words'
import { PageLine } from './page-line'

interface StoppedLineProps {
  readonly place: ItemOfPlace
  readonly onRun: () => void
}

/** Says that the code of a page was stopped because the page is another one now, and which app changed it. */
export const StoppedLine: FC<StoppedLineProps> = ({ place: { workspaceId, projectId, id }, onRun }) => {
  const [now] = useState(() => new Date())
  const { data = [] } = useActivity(workspaceId, projectId)
  const last = data.find(({ place }) => place.in === 'item' && place.id === id)
  return (
    <PageLine
      icon={<Icon name="info" />}
      title="Stopped: the page changed"
      about={last?.app ? `${last.app}, ${sentenceMoment(last.at, now)}` : 'Press Run to start what is there now.'}
      action={{ name: 'Run', kind: 'primary', onPress: onRun }}
    />
  )
}
