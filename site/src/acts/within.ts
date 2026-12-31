import { find, mix, startGliding } from '../scroll/timeline'
import { type Act } from '../stage'
import { type End, leading } from '../strands'

/** The strand of each kind in the list, from the top. The names have its colour. */
const STRAND_OF_KIND = [1, 2, 3, 6, 4, 0, 5]

/** Where the strands begin and end that lead from the names to the window. */
const waysToWindow = (names: readonly HTMLElement[], list: HTMLElement, frame: HTMLElement) => {
  const { left, top, width, height } = frame.getBoundingClientRect()
  const [starts, ends]: [End[], End[]] = [[], []]
  const { bottom } = list.getBoundingClientRect()
  STRAND_OF_KIND.forEach((strand, kind) => {
    if (bottom < top) {
      // The window is below the names, and the strands lead down to it from all of them.
      const x = left + (width * (kind + 0.5)) / names.length
      starts[strand] = { x, y: bottom + 10 }
      ends[strand] = { x, y: top + 20 }
      return
    }
    const name = names[kind].getBoundingClientRect()
    starts[strand] = { x: name.right + 14, y: name.top + name.height / 2 }
    ends[strand] = { x: left + 24, y: top + height / 2 + (kind - 3) * height * 0.07 }
  })
  return leading(starts, ends)
}

/** The names of what is in the app, each with a picture of it. A press on a name shows its picture. */
export const startWithin = (): Act => {
  const section = find('.act.within')
  const frame = find('.window', section)
  const list = find('.kinds', section)
  const names = [...section.querySelectorAll<HTMLElement>('.kinds button')]
  const views = [...section.querySelectorAll<HTMLElement>('.views picture')]
  const lights = names.map((_, kind) => startGliding(Number(kind === 0)))
  let chosen = 0

  const choose = (next: number) => {
    // The new picture comes over the one before, which stays whole below it, so that nothing shines through.
    views.forEach((view, kind) => {
      view.dataset.is = kind === next ? 'here' : kind === chosen ? 'before' : 'away'
    })
    names.forEach((name, kind) => {
      name.setAttribute('aria-pressed', String(kind === next))
    })
    chosen = next
  }
  names.forEach((name, kind) => {
    name.addEventListener('click', () => {
      if (kind !== chosen) {
        choose(kind)
      }
    })
  })
  choose(0)

  return {
    section,
    at: () => {
      const lit = lights.map((light, kind) => light(Number(kind === chosen)))
      return {
        shape: waysToWindow(names, list, frame),
        look: (strand) => {
          const share = lit[STRAND_OF_KIND.indexOf(strand)]
          return { thick: mix(0.55, 1, share), lit: mix(0.4, 1, share) }
        }
      }
    }
  }
}
