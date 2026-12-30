import { EASE, isStill } from '@components/motion'
import styles from './wind-into.module.css'

/** How long it takes, in milliseconds. It is the only thing that takes its time. */
const TIME = 900

/** More lines than these are one thick line. */
const MOST = 12

interface Start {
  readonly x: number
  readonly y: number
  readonly change?: string
}

/** The point that the commit gets in the history when that is open, or else its branch. */
const endOf = (panel: Element) => {
  const point = document.querySelector('[data-commits] circle') ?? panel.querySelector('[data-branch] > svg')
  const box = point?.getBoundingClientRect()
  return box && { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

const drawn = (name: string, values: Record<string, string>) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name)
  Object.entries(values).forEach(([key, value]) => element.setAttribute(key, value))
  return element
}

const wayFrom = ({ x, y }: Start, end: { readonly x: number; readonly y: number }) => {
  const half = (y + end.y) / 2
  return `M${x} ${y}C${x} ${half} ${end.x} ${half} ${end.x} ${end.y}`
}

/** Notes where the files of a commit are now. What it gives winds them into one point of the history, once they are in it. */
export const startWinding = (panel: Element, paths: ReadonlySet<string>) => {
  const starts: Start[] = [...panel.querySelectorAll<HTMLElement>('[role="row"][data-key]')]
    .filter(({ dataset }) => paths.has(dataset.key!))
    .slice(0, MOST)
    .map((row) => {
      const { left, top, height } = (row.querySelector('label') ?? row).getBoundingClientRect()
      return {
        x: left + 8,
        y: top + height / 2,
        change: row.querySelector<HTMLElement>('[data-change]')?.dataset.change
      }
    })
  return () => {
    const end = endOf(panel)
    if (!end || starts.length === 0 || isStill()) {
      return
    }
    const over = drawn('svg', { 'aria-hidden': 'true', class: styles.over })
    for (const start of starts) {
      const line = drawn('path', { d: wayFrom(start, end), pathLength: '1', 'data-change': start.change ?? '' })
      over.append(line)
      line.animate(
        [
          { strokeDashoffset: 1, opacity: 1 },
          { strokeDashoffset: 0, opacity: 1, offset: 0.65 },
          { strokeDashoffset: 0, opacity: 0 }
        ],
        { duration: TIME, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'both' }
      )
    }
    const point = drawn('circle', { cx: `${end.x}`, cy: `${end.y}`, r: '5' })
    over.append(point)
    document.body.append(over)
    const last = point.animate(
      [
        { transform: 'scale(0)', opacity: 1 },
        { transform: 'none', opacity: 1, offset: 0.6 },
        { transform: 'none', opacity: 0 }
      ],
      { duration: TIME * 0.45, delay: TIME * 0.55, easing: EASE, fill: 'both' }
    )
    last.onfinish = () => over.remove()
  }
}
