import { clamp, find, startGliding } from '../scroll/timeline'
import { type Act } from '../stage'
import { holding, opened } from '../strands'
import { linesOf } from './code'
import { type Tour, tours } from './tours'

const make = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, text = '', name = '') => {
  const element = document.createElement(tag)
  element.textContent = text
  element.className = name
  return element
}

/** The words of a step. Those in brackets are what the strands begin at. */
const textOf = (text: string) => {
  const said = make('p')
  const [before, linked, after] = text.split(/[[\]]/)
  said.append(before)
  if (linked) {
    said.append(make('u', linked), after)
  }
  return said
}

/** Three tours of code to go through, drawn as Strander draws them. */
export const startTour = (): Act => {
  const section = find('.tour')
  const stage = find('.led', section)
  const [name, words, contents, file, path, code, dots] = [
    '.name-of-tour',
    '.words-of-step',
    '.contents',
    '.file',
    '.path',
    '.code',
    '.dots'
  ].map((part) => find(part, stage))
  const kinds = [...section.querySelectorAll<HTMLElement>('.kinds-of-tour button')]
  const [back, next] = ['back', 'next'].map((part) => find<HTMLButtonElement>(`[data-go="${part}"]`, stage))
  const [startX, startY, edge, upper, lower] = [0, 1, 2, 3, 4].map(() => startGliding(0))
  let tour: Tour = tours[0]
  /** The opening is 0, and the steps come after it. */
  let at = 0
  let shownFile = ''
  /** What the strands lead to now. */
  let lit: readonly HTMLElement[] = []

  const say = (...parts: HTMLElement[]) => {
    const slide = make('div')
    slide.append(...parts)
    words.replaceChildren(slide)
  }
  const go = (to: number) => {
    at = clamp(to, 0, tour.steps.length)
    stage.dataset.is = at === 0 ? 'opening' : 'step'
    name.textContent = at === 0 ? '' : tour.title
    ;[...dots.children].forEach((dot, step) => {
      const button = find('button', dot)
      dot.toggleAttribute('data-was', step < at)
      if (step === at) {
        button.setAttribute('aria-current', 'step')
      } else {
        button.removeAttribute('aria-current')
      }
    })
    back.disabled = at === 0
    next.disabled = at === tour.steps.length
    if (at === 0) {
      const start = make('button', 'Start the tour', 'button large')
      start.type = 'button'
      start.addEventListener('click', () => {
        go(1)
        next.focus({ preventScroll: true })
      })
      say(make('h3', tour.title), textOf(tour.text), make('p', tour.size, 'size-of-tour'), start)
      lit = [...contents.querySelectorAll<HTMLElement>('li')]
      return
    }
    const step = tour.steps[at - 1]
    say(make('h3', step.title), textOf(step.text))
    if (shownFile !== step.file) {
      shownFile = step.file
      const [short, ...folders] = step.file.replace('change:', '').split('/').reverse()
      path.replaceChildren(make('b', short), ` ${['shop', 'src', ...folders].join('/')}`)
      code.replaceChildren(...linesOf(step.file))
      code.classList.remove('comes')
      void code.offsetWidth
      code.classList.add('comes')
    }
    const lines = [...code.children] as HTMLElement[]
    lit = lines.slice(step.lines[0] - 1, step.lines[1])
    lines.forEach((line) => {
      line.dataset.is = lit.includes(line) ? 'lit' : 'dim'
    })
  }
  const take = (kind: number) => {
    tour = tours[kind]
    kinds.forEach((button, other) => {
      button.setAttribute('aria-pressed', String(other === kind))
    })
    contents.replaceChildren(
      ...tour.steps.map(({ title }, step) => {
        const [item, button] = [make('li'), make('button')]
        button.type = 'button'
        button.append(make('span', String(step + 1)), title)
        button.addEventListener('click', () => {
          go(step + 1)
          next.focus({ preventScroll: true })
        })
        item.append(button)
        return item
      })
    )
    dots.replaceChildren(
      ...[tour.title, ...tour.steps.map(({ title }) => title)].map((title, step) => {
        const [item, button] = [make('li'), make('button')]
        button.type = 'button'
        button.setAttribute('aria-label', title)
        button.title = title
        button.addEventListener('click', () => {
          go(step)
        })
        item.append(button)
        return item
      })
    )
    go(0)
  }
  kinds.forEach((button, kind) => {
    button.addEventListener('click', () => {
      take(kind)
    })
  })
  back.addEventListener('click', () => {
    go(at - 1)
    if (back.disabled) {
      next.focus({ preventScroll: true })
    }
  })
  next.addEventListener('click', () => {
    go(at + 1)
    if (next.disabled) {
      back.focus({ preventScroll: true })
    }
  })
  stage.addEventListener('keydown', ({ key }) => {
    if (key === 'ArrowRight') {
      go(at + 1)
    } else if (key === 'ArrowLeft') {
      go(at - 1)
    }
  })
  take(0)

  return {
    section: stage,
    at: (whole) => {
      const around = stage.getBoundingClientRect()
      const aim = (at === 0 ? contents : file).getBoundingClientRect()
      const [first, last] = [lit[0], lit[lit.length - 1]].map((line) => line.getBoundingClientRect())
      const middle = (first.top + last.bottom) / 2
      const from = words.querySelector('u')?.getClientRects()
      const said = from ? from[from.length - 1] : find('.button', words).getBoundingClientRect()
      const isBeside = aim.left > said.left + 200
      const thick = whole.thick * (isBeside ? 0.7 : 0.8)
      const room = { ...whole, thick }
      const half = Math.max((last.bottom - first.top) / 2 - thick * 2, thick * 6.6)
      // Beside the stage and not in the window, so that all of it moves with the page at once.
      const top = around.top + upper(middle - half - around.top)
      const bottom = around.top + lower(middle + half - around.top)
      const right = edge(at === 0 ? aim.left - 8 : aim.left + 6)
      if (!isBeside) {
        return { shape: holding(room, { x: aim.left / 2, y: around.bottom }, right, top, bottom) }
      }
      const isWords = from !== undefined
      const start = {
        x: startX(said.right - (isWords ? 2 : 12)),
        y: around.top + startY((isWords ? said.bottom + 5 : said.top + said.height / 2) - around.top)
      }
      return { shape: opened(room, start, words.getBoundingClientRect().right, right, top, bottom) }
    }
  }
}
