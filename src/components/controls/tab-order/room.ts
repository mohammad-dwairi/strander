export interface Room {
  /** How wide the row is beside the tab of the home page. */
  readonly width: number
  /** The room between two tabs, and that of the button for the others. */
  readonly gap: number
  readonly more: number
  /** How narrow each tab can be, by its id. */
  readonly widths: ReadonlyMap<string, number>
}

/** A part of a pixel is no reason to hide a tab. */
const NEARLY = 1

/**
 * The tabs that find no room in their row. The ones that the person used last stay in sight, so that the row changes only
 * when they go to one that is not in it. The one on screen is always there.
 */
export const withoutRoom = (
  { width, gap, more, widths }: Room,
  byUse: readonly string[],
  openId?: string
): readonly string[] => {
  const ids = byUse.filter((id) => widths.has(id))
  const all = ids.reduce((sum, id) => sum + widths.get(id)! + gap, -gap)
  if (all <= width + NEARLY) {
    return []
  }
  const order = openId && ids.includes(openId) ? [openId, ...ids.filter((id) => id !== openId)] : ids
  let left = width - more
  const end = order.findIndex((id) => {
    left -= widths.get(id)! + gap
    return left < 0 && id !== openId
  })
  return end < 0 ? [] : order.slice(end)
}
