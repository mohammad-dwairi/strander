import { find } from '../../scroll/timeline'

/** The strand of a step, as the app draws it: on from below the words, past their column, and to the lines that they are about. */
export const startThread = (stage: HTMLElement) => {
  const drawing = find<SVGSVGElement>('.thread', stage)
  const [way, side] = [find<SVGPathElement>('path', drawing), find<SVGRectElement>('rect', drawing)]
  const words = find('.words-of-step', stage)
  const code = find('.code', stage)

  const draw = () => {
    const from = words.querySelector('u')?.getClientRects()
    const lit = code.querySelectorAll<HTMLElement>('[data-is="lit"]')
    const said = from?.[from.length - 1]
    const isStep = stage.dataset.is === 'step' && said !== undefined && lit.length > 0
    drawing.toggleAttribute('data-away', !isStep)
    if (!isStep) {
      return
    }
    const { left, top } = stage.getBoundingClientRect()
    const column = words.getBoundingClientRect()
    const sheet = code.getBoundingClientRect()
    const upper = lit[0].getBoundingClientRect().top - top
    const lower = lit[lit.length - 1].getBoundingClientRect().bottom - top
    const x = sheet.left - left
    side.setAttribute('x', String(x))
    side.setAttribute('y', String(upper))
    side.setAttribute('height', String(lower - upper))
    // In a narrow window the code is below the words, and the lines alone are marked.
    const isBeside = sheet.left >= column.right
    const edge = column.right - left
    const [startX, startY, middle] = [said.right - left, said.bottom - top + 3, (upper + lower) / 2]
    const bend = (x - edge) * 0.6
    way.setAttribute(
      'd',
      isBeside
        ? `M${startX} ${startY}H${Math.max(edge, startX)}C${edge + bend} ${startY} ${x - bend} ${middle} ${x} ${middle}`
        : ''
    )
  }
  new ResizeObserver(draw).observe(stage)
  return () => {
    draw()
    // It is drawn from the words to the lines, each time anew.
    drawing.classList.remove('draws')
    void drawing.getBoundingClientRect()
    drawing.classList.add('draws')
  }
}
