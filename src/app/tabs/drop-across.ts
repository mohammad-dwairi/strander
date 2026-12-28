import { NEAR, spotAt, type TabDrop } from '@components/controls'

/**
 * Where a tab goes that is dropped outside of its own row: between the tabs of the other side, onto that side, or onto the
 * right half of a page that has one side alone, which is split by that.
 */
export const dropAcross = (
  row: Element,
  id: string,
  point: { readonly x: number; readonly y: number },
  from: 0 | 1,
  others: readonly string[],
  onDrop: (beforeId: string | null) => void
): TabDrop | undefined => {
  const [first, second] = row.closest('main')!.querySelectorAll<HTMLElement>(':scope > [data-side-of-page]')
  const side = second && from === 0 ? second : first
  const { left, top, right, bottom } = side.getBoundingClientRect()
  const tabs = side.querySelector('nav')!
  const end = tabs.getBoundingClientRect().bottom
  const start = second ? left : (left + right) / 2
  const { x, y } = point
  if (x < start || x > right || y < top - NEAR || y > bottom) {
    return
  }
  if (second && y <= end) {
    const spot = spotAt(tabs, others, id, point)
    if (spot) {
      return { line: spot.line, onDrop: () => onDrop(spot.beforeId) }
    }
  }
  // Near its own row a tab changes its place there.
  if (!second && y < end + NEAR) {
    return
  }
  return {
    area: {
      left: start,
      top: end,
      width: right - start,
      height: bottom - end
    },
    onDrop: () => onDrop(null)
  }
}
