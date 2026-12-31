import { between, find, isCalm, mix } from '../scroll/timeline'

/** The light theme over the dark one, as far as the page was scrolled, until the person moves it. */
export const startCompare = () => {
  const compare = find('.compare')
  const range = find<HTMLInputElement>('input', compare)
  let isTheirs = isCalm()
  const place = (share: number) => {
    compare.style.setProperty('--shown', `${share}%`)
  }
  range.addEventListener('input', () => {
    isTheirs = true
    place(range.valueAsNumber)
  })
  place(range.valueAsNumber)
  window.addEventListener(
    'scroll',
    () => {
      const { top, height } = compare.getBoundingClientRect()
      if (!isTheirs && top < window.innerHeight && top > -height) {
        const share = mix(12, 88, 1 - between(top, -height * 0.1, window.innerHeight * 0.75))
        range.value = String(share)
        place(share)
      }
    },
    { passive: true }
  )
}
