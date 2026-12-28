import type { Tab } from '@app/tabs'
import { KindMark, TrackerIcon, trackerTabAt } from '@records/tracker'
import type { OpenTrackers } from './use-open-trackers'

/** The tab with that id, or nothing for a tab of anything else, or of what is gone. */
export const tabOf = ({ list, works }: OpenTrackers, id: string): Tab | undefined => {
  const place = trackerTabAt(id)
  if (!place) {
    return undefined
  }
  const { trackerId, ticketId } = place
  if (!ticketId) {
    const found = list?.find(({ tracker }) => tracker.id === trackerId)
    return found && { id, icon: <TrackerIcon />, title: found.tracker.details.name }
  }
  const work = works.get(trackerId)
  const ticket = work?.ticket(ticketId)
  return work && ticket && { id, icon: <KindMark kind={ticket.kind} />, title: `${work.keyOf(ticket)} ${ticket.title}` }
}
