import { linesOf } from '../acts/tour/code'
import { light, make, pathOf, textOf } from '../acts/tour/stage'
import { tours } from '../acts/tour/tours'
import { find } from '../scroll/timeline'
import { startSwipe } from './swipe'

/** A code tour for a thumb: each step is a card with its words and its lines. */
export const startTourOnPhone = (section: HTMLElement) => {
  const swipe = find('.swipe', section)
  const onward = find<HTMLButtonElement>('.onward', swipe)
  const [tour] = tours
  find('.track', swipe).append(
    ...tour.steps.map(({ title, text, file, lines }) => {
      const step = make('li')
      const [sheet, path, code] = [make('div', '', 'file'), make('p', '', 'path'), make('ol', '', 'code')]
      path.append(...pathOf(file))
      code.append(...linesOf(file))
      light(code, lines)
      sheet.append(path, code)
      step.append(make('h3', title), textOf(text), sheet)
      return step
    })
  )
  const { go, shown, count } = startSwipe(swipe, (at) => {
    onward.textContent = at === tour.steps.length - 1 ? 'Begin again' : 'Next step'
  })
  onward.addEventListener('click', () => {
    go((shown() + 1) % count)
  })
}
