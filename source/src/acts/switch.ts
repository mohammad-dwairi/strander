import { find, startGliding } from '../scroll/timeline'
import { type Act } from '../stage'
import { connected } from '../strands'

/** The strand goes to the app that is pressed, and what it leads to does not move. */
export const startSwitch = (): Act => {
  const section = find('.act.switch')
  const tile = find('.tile', section)
  const names = [...section.querySelectorAll<HTMLElement>('li button')]
  const [across, down] = [startGliding(0), startGliding(0)]
  let chosen = 0

  const choose = (next: number) => {
    chosen = next
    names.forEach((name, app) => {
      name.setAttribute('aria-pressed', String(app === next))
    })
  }
  names.forEach((name, app) => {
    name.addEventListener('click', () => {
      choose(app)
    })
  })
  choose(0)

  return {
    section,
    at: (room) => {
      const { left, top, width } = tile.getBoundingClientRect()
      const name = names[chosen].getBoundingClientRect()
      // Beside the icon and not in the window, so that it moves with the page at once.
      const app = {
        x: left + across(name.right + 16 - left),
        y: top + down(name.top + name.height / 2 - top)
      }
      const ring = { x: left + width / 2, y: top + width / 2, radius: width * 0.86 }
      return { shape: connected(room, ring, app) }
    }
  }
}
