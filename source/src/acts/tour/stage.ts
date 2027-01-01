import { clamp, find } from '../../scroll/timeline'
import { linesOf } from './code'
import { startThread } from './thread'
import { type Step, type Tour } from './tours'

export const make = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, text = '', name = '') => {
  const element = document.createElement(tag)
  element.textContent = text
  element.className = name
  return element
}

/** The words of a step. Those in brackets lead to the lines. */
export const textOf = (text: string) => {
  const said = make('p')
  const [before, linked, after] = text.split(/[[\]]/)
  said.append(before)
  if (linked) {
    said.append(make('u', linked), after)
  }
  return said
}

/** The name of a file, and the folders that it is in. */
export const pathOf = (file: string) => {
  const [short, ...folders] = file.replace('change:', '').split('/').reverse()
  return [make('b', short), ` ${['shop', 'src', ...folders.reverse()].join('/')}`]
}

/** Only the lines that a step is about stay light. */
export const light = (code: HTMLElement, [first, last]: Step['lines']) => {
  ;[...code.children].forEach((line, index) => {
    ;(line as HTMLElement).dataset.is = index + 1 >= first && index + 1 <= last ? 'lit' : 'dim'
  })
}

/** Starts an animation anew on something that is there already. */
const comeAgain = (element: HTMLElement) => {
  element.classList.remove('comes')
  void element.offsetWidth
  element.classList.add('comes')
}

export interface Stage {
  readonly open: (tour: Tour) => void
  readonly next: HTMLButtonElement
  readonly close: HTMLButtonElement
}

/** A tour over the whole window: what a step says, large, and beside it the lines that this is about. */
export const startStage = (stage: HTMLElement, onClose: () => void): Stage => {
  const [name, words, contents, path, code, dots] = [
    '.name-of-tour',
    '.words-of-step',
    '.contents',
    '.path',
    '.code',
    '.dots'
  ].map((part) => find(part, stage))
  const [back, next, close] = ['back', 'next', 'close'].map((part) =>
    find<HTMLButtonElement>(`[data-go="${part}"]`, stage)
  )
  const thread = startThread(stage)
  let tour: Tour | undefined
  /** The opening is 0, and the steps come after it. */
  let at = 0
  let shownFile = ''

  const showStep = ({ steps }: Tour) => {
    const { title, text, file, lines } = steps[at - 1]
    words.replaceChildren(make('h3', title), textOf(text))
    if (shownFile !== file) {
      shownFile = file
      path.replaceChildren(...pathOf(file))
      code.replaceChildren(...linesOf(file))
      comeAgain(code)
    }
    light(code, lines)
  }
  const go = (to: number) => {
    if (!tour) {
      return
    }
    at = clamp(to, 0, tour.steps.length)
    stage.dataset.is = at === 0 ? 'opening' : 'step'
    name.textContent = at === 0 ? '' : tour.title
    ;[...dots.children].forEach((dot, step) => {
      dot.toggleAttribute('data-was', step < at)
      const button = find('button', dot)
      if (step === at) {
        button.setAttribute('aria-current', 'step')
      } else {
        button.removeAttribute('aria-current')
      }
    })
    const hadFocus = document.activeElement === back || document.activeElement === next
    back.disabled = at === 0
    next.disabled = at === tour.steps.length
    if (hadFocus && document.activeElement !== back && document.activeElement !== next) {
      ;(back.disabled ? next : back).focus({ preventScroll: true })
    }
    if (at === 0) {
      words.replaceChildren(make('h3', tour.title), textOf(tour.text), make('p', tour.size, 'size-of-tour'))
    } else {
      showStep(tour)
    }
    comeAgain(words)
    thread()
  }
  const buttonFor = (step: number) => {
    const button = make('button')
    button.type = 'button'
    button.addEventListener('click', () => {
      go(step)
    })
    return button
  }
  const open = (next: Tour) => {
    tour = next
    shownFile = ''
    const titles = next.steps.map(({ title }) => title)
    contents.replaceChildren(
      ...titles.map((title, step) => {
        const [item, button] = [make('li'), buttonFor(step + 1)]
        button.append(make('span', String(step + 1)), title)
        item.append(button)
        return item
      })
    )
    dots.replaceChildren(
      ...[next.title, ...titles].map((title, step) => {
        const [item, button] = [make('li'), buttonFor(step)]
        button.setAttribute('aria-label', title)
        button.title = title
        item.append(button)
        return item
      })
    )
    go(0)
  }
  back.addEventListener('click', () => {
    go(at - 1)
  })
  next.addEventListener('click', () => {
    go(at + 1)
  })
  close.addEventListener('click', onClose)
  stage.addEventListener('keydown', ({ key }) => {
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      go(at + (key === 'ArrowRight' ? 1 : -1))
    } else if (key === 'Escape') {
      onClose()
    }
  })
  return { open, next, close }
}
