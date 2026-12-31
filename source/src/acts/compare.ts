import { find } from '../scroll/timeline'

/** The light theme over the dark one, as far as the person moves it. */
export const startCompare = () => {
  const compare = find('.compare')
  const range = find<HTMLInputElement>('input', compare)
  const place = () => {
    compare.style.setProperty('--shown', `${range.valueAsNumber}%`)
  }
  range.addEventListener('input', place)
  place()
}
