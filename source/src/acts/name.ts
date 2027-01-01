import { clamp, find, isCalm, mix } from '../scroll/timeline'

/** The size of the name in the bar, beside that above the first words. */
const IN_BAR = 0.46

/** How high the bar is on a phone. */
const BAR = 68

/** On a phone the bar offers the download only once the large button for it, below the first words, is scrolled away. */
const startDownloadInBar = () => {
  const bar = find('.bar')
  const large = find('.open [data-download]')
  const look = () => {
    bar.toggleAttribute('data-is-first', large.getBoundingClientRect().bottom > BAR)
  }
  new IntersectionObserver(look, { rootMargin: `-${BAR}px 0px 0px` }).observe(large)
  look()
}

/** The logo and the name stand above the first words, and go to their place in the bar as the page is scrolled. */
export const startName = () => {
  startDownloadInBar()
  const name = find('.bar .name')
  const mark = find('.mark', name)
  const room = find('.room-of-name')
  if (isCalm()) {
    return
  }
  document.documentElement.dataset.name = 'moves'
  /** How far it is from its place in the bar, with the page at its top. */
  let [x, y] = [0, 0]
  const move = () => {
    // A room without height is that of a phone on its side.
    const share = room.offsetHeight === 0 ? 0 : 1 - clamp(window.scrollY / y)
    mark.style.transform = `translate(${x * share}px, ${y * share}px) scale(${mix(IN_BAR, 1, share)})`
  }
  const isDrawnByScroll = CSS.supports('animation-timeline', 'scroll()')
  const measure = () => {
    const from = name.getBoundingClientRect()
    const to = room.getBoundingClientRect()
    x = to.left + (to.width - mark.offsetWidth) / 2 - from.left
    if (getComputedStyle(room).textAlign !== 'center') {
      x = to.left - from.left
    }
    y = Math.max(1, to.top + window.scrollY - from.top)
    if (isDrawnByScroll) {
      mark.style.setProperty('--x', `${x}px`)
      mark.style.setProperty('--y', `${y}px`)
    } else {
      move()
    }
  }
  if (!isDrawnByScroll) {
    window.addEventListener('scroll', move, { passive: true })
  }
  new ResizeObserver(measure).observe(document.body)
  void document.fonts.ready.then(measure)
  measure()
}
