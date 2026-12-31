import { clamp, find, startGliding } from '../scroll/timeline'
import { type Act } from '../stage'
import { holding } from '../strands'

/** An example of a tour of code: each step lights its lines, and the strands take hold of them. */
export const startTour = (): Act => {
  const section = find('.act.tour')
  const file = find('.file', section)
  const steps = [...section.querySelectorAll<HTMLElement>('.steps li')]
  const lines = [...section.querySelectorAll<HTMLElement>('.code li')]
  const dots = [...section.querySelectorAll<HTMLElement>('.dots span')]
  const back = find<HTMLButtonElement>('[data-go="back"]', section)
  const next = find<HTMLButtonElement>('[data-go="next"]', section)
  const [upper, lower] = [startGliding(0), startGliding(0)]
  let chosen = 0
  let lit: readonly HTMLElement[] = []

  const go = (to: number) => {
    chosen = clamp(to, 0, steps.length - 1)
    const [first, last] = (steps[chosen].dataset.lines ?? '1 1').split(' ').map(Number)
    lit = lines.slice(first - 1, last)
    steps.forEach((step, at) => {
      step.dataset.is = at === chosen ? 'here' : 'away'
    })
    lines.forEach((line) => {
      line.dataset.is = lit.includes(line) ? 'lit' : 'dim'
    })
    dots.forEach((dot, at) => {
      dot.dataset.is = at < chosen ? 'before' : at === chosen ? 'here' : 'after'
    })
    back.disabled = chosen === 0
    next.textContent = chosen === steps.length - 1 ? 'Start again' : 'Next step'
  }
  const goBack = () => {
    go(chosen - 1)
    if (back.disabled) {
      next.focus({ preventScroll: true })
    }
  }
  back.addEventListener('click', goBack)
  next.addEventListener('click', () => {
    go(chosen === steps.length - 1 ? 0 : chosen + 1)
  })
  section.addEventListener('keydown', ({ key }) => {
    if (key === 'ArrowRight') {
      go(chosen + 1)
    } else if (key === 'ArrowLeft') {
      goBack()
    }
  })
  go(0)

  return {
    section,
    at: (room) => {
      const { left, top } = file.getBoundingClientRect()
      const first = lit[0].getBoundingClientRect()
      const last = lit[lit.length - 1].getBoundingClientRect()
      const middle = (first.top + last.bottom) / 2
      const half = Math.max((last.bottom - first.top) / 2 - room.thick * 2, room.thick * 6.6)
      // Beside the file and not in the window, so that it moves with the page at once.
      const from = top + upper(middle - half - top)
      const to = top + lower(middle + half - top)
      // It comes from below the light sheet that follows.
      const foot = { x: left - Math.max(18, room.width * 0.035), y: section.getBoundingClientRect().bottom + 60 }
      return { shape: holding(room, foot, left + 6, from, to) }
    }
  }
}
