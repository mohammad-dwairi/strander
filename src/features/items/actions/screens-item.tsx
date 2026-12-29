import type { FC } from 'react'

import { Icon, MenuItem, Submenu } from '@components/controls'
import type { Screens } from '@ipc/types/screens'

/** Where a new screen starts when a document is presented, beside the breaks that the person made. */
const screenWords: Record<Screens, string> = {
  headings: 'Headings',
  'all-headings': 'Headings and small headings',
  breaks: 'Screen breaks only'
}

interface ScreensItemProps {
  readonly current: Screens
  readonly onChoose: (screens: Screens) => void
}

/** Chooses where a new screen of a document starts. */
export const ScreensItem: FC<ScreensItemProps> = ({ current, onChoose }) => (
  <Submenu icon={<Icon name="screen-break" />} name="New screen at">
    {(Object.keys(screenWords) as Screens[]).map((screens) => (
      <MenuItem
        key={screens}
        name={screenWords[screens]}
        isCurrent={screens === current}
        onAction={() => onChoose(screens)}
      />
    ))}
  </Submenu>
)
