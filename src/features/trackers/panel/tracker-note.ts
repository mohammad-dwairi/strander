import type { TrackerSummary } from '@ipc/types/tracker-summary'
import { leftWords } from '@records/tracker'

/** How a tracker is, in a line: its sprint and what is left of it, or how much there is to do. */
export const trackerNote = ({ open, running }: TrackerSummary, today: string) => {
  if (!running) {
    return `${open} open`
  }
  const { number, details } = running
  return `Sprint ${number}, ${details.days ? leftWords(details.days, today).toLowerCase() : `${open} open`}`
}
