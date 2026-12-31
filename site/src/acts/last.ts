import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { coiled } from '../strands'

/** Everything is wound around Strander. */
export const startLast = (): Act => {
  const section = find('.act.last')
  const tile = find('.tile', section)
  return {
    section,
    hold: find('.hold', section),
    beginsCovered: true,
    isLast: true,
    at: (_, room) => {
      const { left, top, width } = tile.getBoundingClientRect()
      return { from: coiled(room, { x: left + width / 2, y: top + width / 2, radius: width * 0.86 }), isShy: true }
    }
  }
}
