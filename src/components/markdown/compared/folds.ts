import type { ComparedBlock } from './compare'

/** How many blocks beside a change stay in sight, so that it is seen where it is. */
const BESIDE = 1

/** The fewest blocks that are worth a fold. */
const FEWEST = 3

/** Blocks in sight, or as many that stayed the same, from the block `at` on. */
export type Row =
  | { readonly is: 'block'; readonly at: number; readonly block: ComparedBlock }
  | { readonly is: 'fold'; readonly at: number; readonly count: number }

/** The blocks with their long runs of equal ones folded, but those that were opened. */
export const foldedBlocks = (blocks: readonly ComparedBlock[], opened: ReadonlySet<number>): Row[] => {
  const isNear = (at: number) => blocks.slice(Math.max(0, at - BESIDE), at + BESIDE + 1).some((one) => one.isChanged)
  const rows: Row[] = []
  for (let at = 0; at < blocks.length; at += 1) {
    let end = at
    while (end < blocks.length && !isNear(end)) {
      end += 1
    }
    if (end - at >= FEWEST && !opened.has(at)) {
      rows.push({ is: 'fold', at, count: end - at })
      at = end - 1
      continue
    }
    for (const last = Math.max(end, at + 1); at < last; at += 1) {
      rows.push({ is: 'block', at, block: blocks[at] })
    }
    at -= 1
  }
  return rows
}
