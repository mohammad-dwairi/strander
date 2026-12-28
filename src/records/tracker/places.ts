/** A tracker, or one of its tickets, that has a tab. */
export interface TrackerTab {
  readonly trackerId: string
  /** Nothing for the tracker itself. */
  readonly ticketId?: string
}

const PREFIX = 'tracker:'

/** The id of the tab of a tracker or of a ticket. No item has it, because theirs are UUIDs. */
export const trackerTabId = ({ trackerId, ticketId }: TrackerTab) =>
  PREFIX + trackerId + (ticketId ? `/${ticketId}` : '')

/** What the tab of that id shows, or nothing for a tab of anything else. */
export const trackerTabAt = (id?: string): TrackerTab | undefined => {
  if (!id?.startsWith(PREFIX)) {
    return undefined
  }
  const [trackerId, ticketId] = id.slice(PREFIX.length).split('/')
  return { trackerId, ticketId }
}
