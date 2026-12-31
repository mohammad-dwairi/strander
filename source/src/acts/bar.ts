import { find } from '../scroll/timeline'

/** The bar has the colours of what is below it. */
export const startBar = () => {
  const bar = find('.bar')
  const sheets = [...document.querySelectorAll<HTMLElement>('.sheet')]
  const look = () => {
    const middle = bar.offsetHeight / 2
    const isOnSheet = sheets.some((sheet) => {
      const { top, bottom } = sheet.getBoundingClientRect()
      return top < middle && bottom > middle
    })
    bar.dataset.on = isOnSheet ? 'sheet' : 'stage'
  }
  window.addEventListener('scroll', look, { passive: true })
  look()
}
