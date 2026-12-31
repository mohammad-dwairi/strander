import { change, clamp, find, mix } from '../scroll/timeline'
import { type Act } from '../stage'
import { connected, type End, type Room } from '../strands'

/** The sheet above has gone when one height was scrolled. Then each app has its turn. */
const FIRST_APP = 0.9
const EACH_APP = 0.5

const endOf = (name: HTMLElement): End => {
  const { right, top, height } = name.getBoundingClientRect()
  return { x: right + 16, y: top + height / 2 }
}

/** The strand goes from one app to the next, and what it leads to does not move. */
export const startSwitch = (): Act => {
  const section = find('.act.switch')
  const tile = find('.tile', section)
  const names = [...section.querySelectorAll<HTMLElement>('li button')]

  names.forEach((name, app) => {
    name.addEventListener('click', () => {
      const top = section.offsetTop + (FIRST_APP + (app + 0.5) * EACH_APP) * window.innerHeight
      window.scrollTo({ top, behavior: 'smooth' })
    })
  })

  const appEnd = (scrolled: number): End => {
    const at = clamp((scrolled - FIRST_APP) / EACH_APP - 0.5, 0, names.length - 1)
    const app = Math.min(Math.floor(at), names.length - 2)
    const [here, next] = [endOf(names[app]), endOf(names[app + 1])]
    const share = change(at - app, 0.25, 0.75)
    names.forEach((name, index) => {
      name.setAttribute('aria-current', String(index === Math.round(app + share)))
    })
    return { x: mix(here.x, next.x, share), y: mix(here.y, next.y, share) }
  }

  return {
    section,
    hold: find('.hold', section),
    beginsCovered: true,
    at: (scrolled: number, room: Room) => {
      const { left, top, width } = tile.getBoundingClientRect()
      const ring = { x: left + width / 2, y: top + width / 2, radius: width * 0.86 }
      return { from: connected(room, ring, appEnd(scrolled)) }
    }
  }
}
