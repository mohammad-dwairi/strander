import { find, mix, smooth } from '../scroll/timeline'
import { type Act } from '../stage'
import { type Room, running } from '../strands'

/** What the cable goes behind on its way down the page. */
const STOPS = ['.slides', '.sights', '.desk .paper', '.tour .frame', '.compare']

/** How far it is from the middle at most, so that it goes past the words of each part. */
const ASIDE = 540

/** One cable ties the parts of the page together: from each window to the next, at the right of the words between them. */
export const startTies = (): Act[] => {
  const stops = STOPS.map((stop) => find(stop))
  const names = find('.kinds')
  /** The room of the pictures is as wide as the page. The one in the middle is as wide as the names above it. */
  const boxOf = (stop: HTMLElement) => {
    const box = stop.getBoundingClientRect()
    const { left, width } = names.getBoundingClientRect()
    return stop === stops[0] ? new DOMRect(left, box.top, width, box.height) : box
  }
  return stops.slice(1).map((next, at) => {
    const last = stops[at]
    const ends = () => [boxOf(last), boxOf(next)] as const
    return {
      section: {
        getBoundingClientRect: () => {
          const [above, below] = ends()
          return new DOMRect(0, above.top, 1, below.bottom - above.top)
        }
      },
      isWhole: true,
      at: (whole) => {
        const isNarrow = whole.width < 860
        const room: Room = { ...whole, thick: whole.thick * (isNarrow ? 0.62 : 0.8) }
        const [above, below] = ends()
        // On a phone the words have the whole width, and it goes down in the margin.
        const aside = isNarrow ? 10 : room.width / 2 + Math.min(ASIDE, room.width * 0.38)
        const behind = ({ left, right }: DOMRect) => (isNarrow ? left + 36 : Math.min(aside, right - 60))
        const bend = isNarrow ? 56 : 130
        const [top, bottom] = [above.bottom - 50, below.top + 60]
        const line = (y: number) =>
          mix(behind(above), aside, smooth((y - above.bottom + 20) / bend)) +
          mix(0, behind(below) - aside, smooth((y - below.top + bend) / (bend + 20)))
        return { shape: running(room, { at: line, top, bottom, from: top }) }
      }
    }
  })
}
