import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { winding } from '../strands'

/** The icon winds the strands into a cable, for as long as it is in sight. */
export const startWind = (): Act => {
  const section = find('.act.winds')
  const tile = find('.tile', section)
  return {
    section,
    at: (room) => {
      const { left, top, width, height } = tile.getBoundingClientRect()
      return { shape: winding(room, { x: left + width / 2, y: top + height / 2 }), isShy: true }
    }
  }
}
