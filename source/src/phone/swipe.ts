import { clamp, find, isCalm } from '../scroll/timeline'

/** Things beside one another that a finger goes through. A bead for each says which one is here, and goes to it. */
export const startSwipe = (swipe: HTMLElement, onShow?: (at: number) => void) => {
  const track = find('.track', swipe)
  const beads = find('.beads', swipe)
  const items = [...track.children] as HTMLElement[]
  let shown = -1

  const placeOf = (item: HTMLElement) => item.offsetLeft + item.offsetWidth / 2 - track.clientWidth / 2
  const go = (to: number) => {
    const item = items[clamp(to, 0, items.length - 1)]
    track.scrollTo({ left: placeOf(item), behavior: isCalm() ? 'instant' : 'smooth' })
  }
  const buttons = items.map((item, at) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label', item.querySelector('h3')?.textContent ?? '')
    button.addEventListener('click', () => {
      go(at)
    })
    const bead = document.createElement('li')
    bead.append(button)
    beads.append(bead)
    return button
  })
  const look = () => {
    const distances = items.map((item) => Math.abs(placeOf(item) - track.scrollLeft))
    const now = distances.indexOf(Math.min(...distances))
    if (now === shown) {
      return
    }
    shown = now
    buttons.forEach((button, at) => {
      button.toggleAttribute('data-was', at < now)
      button.setAttribute('aria-current', String(at === now))
    })
    onShow?.(now)
  }
  track.addEventListener('scroll', look, { passive: true })
  look()
  return { go, count: items.length, shown: () => shown }
}
