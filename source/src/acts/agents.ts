import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { between } from '../strands'

/** What agents do, one thing at a time: the names at the left, and a cable from the chosen one to its picture. */
export const startAgents = (): Act => {
  const section = find('.agents')
  const list = find('.deeds', section)
  const items = [...list.querySelectorAll<HTMLElement>('li')]
  const names = items.map((item) => find('button', item))
  const sights = find('.sights', section)
  const figures = [...sights.querySelectorAll<HTMLElement>('figure')]
  let chosen = 0

  const choose = (next: number) => {
    chosen = next
    names.forEach((name, at) => {
      name.setAttribute('aria-pressed', String(at === next))
      items[at].dataset.is = figures[at].dataset.is = at === next ? 'here' : 'away'
    })
  }
  names.forEach((name, at) => {
    name.addEventListener('click', () => {
      choose(at)
    })
  })
  choose(0)

  return {
    section,
    at: (whole) => {
      const room = { ...whole, thick: whole.thick * 0.7 }
      const name = names[chosen].getBoundingClientRect()
      const picture = sights.getBoundingClientRect()
      if (picture.left < name.right) {
        // The picture is below the names.
        const x = picture.left + picture.width / 2
        return { shape: between(room, { x, y: list.getBoundingClientRect().bottom }, { x, y: picture.top + 20 }) }
      }
      const y = name.top + name.height / 2
      return { shape: between(room, { x: name.right - 12, y }, { x: picture.left + 20, y }) }
    }
  }
}
