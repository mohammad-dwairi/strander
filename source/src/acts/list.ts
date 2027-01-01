import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { parted } from '../strands'

/** The list of what else there is. Each strand of a cable becomes the line below one of its rows. */
export const startList = (): Act => {
  const section = find('.all')
  const picture = find('.compare')
  const head = find('h2', section)
  const rows = [...section.querySelectorAll<HTMLElement>('dl > div')]
  return {
    // The cable comes from behind the picture above.
    section: find('.ends'),
    at: (whole) => {
      const room = { ...whole, thick: whole.thick * (whole.isNarrow ? 0.5 : 0.62) }
      const { left, bottom } = picture.getBoundingClientRect()
      const lane = head.getBoundingClientRect().left / 2
      const lanes = room.isNarrow ? 9 : lane
      return {
        shape: parted(
          room,
          { x: left + 60, y: bottom - 30 },
          lanes,
          head.getBoundingClientRect().top - 10,
          rows.map((row) => row.getBoundingClientRect().bottom),
          room.width + 20
        )
      }
    }
  }
}
