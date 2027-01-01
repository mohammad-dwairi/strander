import { startLast } from '../acts/last'
import { startOpen } from '../acts/open'
import { startApps } from '../acts/switch'
import { bringIntoView, find } from '../scroll/timeline'
import { type Act } from '../stage'
import { between } from '../strands'
import { startExample } from './example'
import { startSending } from './send'
import { startSwipe } from './swipe'
import { startTourOnPhone } from './tour'

/** A short piece of the cable, from a bead to another, leads down to the next part. */
const startTie = (tie: HTMLElement): Act => ({
  section: tie,
  isWhole: true,
  at: (room) => {
    const { left, width, top, bottom } = tie.getBoundingClientRect()
    const x = left + width / 2
    return { shape: between({ ...room, thick: room.thick * 0.75 }, { x, y: top + 8 }, { x, y: bottom - 8 }, true) }
  }
})

/** The page for a phone. It has an order, pictures and words of its own. */
export const startPhone = (): Act[] => {
  const page = find('.on-phone')
  startSending(page)
  startSwipe(find('.has .swipe', page))
  startExample()
  const any = find('.any', page)
  const { card } = startApps(any)
  any.querySelectorAll('.apps button').forEach((button) => {
    button.addEventListener('click', () => {
      bringIntoView(card)
    })
  })
  startTourOnPhone(find('.led', page))
  return [startOpen(page, true), ...[...page.querySelectorAll<HTMLElement>('.tie')].map(startTie), startLast(page)]
}
