import { clamp, find, isCalm } from '../scroll/timeline'

/** What is in the app, as pictures beside one another: moved by a finger, by the names above, or by the buttons below. */
export const startInside = () => {
  const section = find('.inside')
  const slides = find('.slides', section)
  const pictures = [...slides.children] as HTMLElement[]
  const names = [...section.querySelectorAll<HTMLElement>('.kinds button')]
  const words = [...section.querySelectorAll<HTMLElement>('.said p')]
  const [before, next] = ['before', 'next'].map((name) => find<HTMLButtonElement>(`[data-go="${name}"]`, section))
  let shown = -1

  const show = (now: number) => {
    if (now === shown) {
      return
    }
    shown = now
    pictures.forEach((picture, at) => {
      picture.dataset.is = at === now ? 'here' : 'away'
    })
    names.forEach((name, at) => {
      name.setAttribute('aria-pressed', String(at === now))
    })
    words.forEach((word, at) => {
      word.dataset.is = at === now ? 'here' : 'away'
    })
    before.disabled = now === 0
    next.disabled = now === pictures.length - 1
  }
  const placeOf = (at: number) => {
    const { offsetLeft, offsetWidth } = pictures[at]
    return offsetLeft + offsetWidth / 2 - slides.clientWidth / 2
  }
  const go = (to: number) => {
    slides.scrollTo({ left: placeOf(clamp(to, 0, pictures.length - 1)), behavior: isCalm() ? 'instant' : 'smooth' })
  }
  const look = () => {
    const distances = pictures.map((_, at) => Math.abs(placeOf(at) - slides.scrollLeft))
    show(distances.indexOf(Math.min(...distances)))
  }
  slides.addEventListener('scroll', look, { passive: true })
  names.forEach((name, at) => {
    name.addEventListener('click', () => {
      go(at)
    })
  })
  before.addEventListener('click', () => {
    go(shown - 1)
  })
  next.addEventListener('click', () => {
    go(shown + 1)
  })
  pictures.forEach((picture, at) => {
    picture.addEventListener('click', () => {
      go(at)
    })
  })
  look()
}
