import type { FC } from 'react'

import type { TrackerAt } from '@ipc/types/tracker-at'
import { useWork } from '@records/tracker'
import { count } from '@records/words'
import { partsOfTracker, viewIn } from '../record'

interface AboutTrackerProps {
  readonly tracker: TrackerAt
  /** The address of the link, which can say what of it is shown. */
  readonly href: string
}

/** How much of a tracker a document shows. */
export const AboutTracker: FC<AboutTrackerProps> = ({ tracker, href }) => {
  const work = useWork([tracker]).works.get(tracker.id)
  const view = viewIn(href)
  if (view === 'progress') {
    return 'How far its epics are now'
  }
  const shown = work ? partsOfTracker(work, view).shown.length : 0
  return shown > 0 ? `${count(shown, 'item')}, as ${shown === 1 ? 'it is' : 'they are'} now` : 'What it says now'
}
