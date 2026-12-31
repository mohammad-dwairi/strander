import { type FC, useLayoutEffect, useRef, useState } from 'react'

import styles from './strand.module.css'

/** Where the words end, where their column does, and the lines that they are about, as far as all are in sight. */
interface Ends {
  readonly from: { readonly x: number; readonly y: number }
  readonly edge: number
  readonly x: number
  readonly top: number
  readonly bottom: number
}

const measure = (around: HTMLElement, words: Element): Ends | undefined => {
  const lines = [...around.querySelectorAll('.cm-litLine')]
  const pane = lines[0]?.closest('.cm-editor')
  const column = words.closest('[data-column]')
  if (!pane || !column) {
    return undefined
  }
  const { left, top } = around.getBoundingClientRect()
  const [text, code] = [column, pane].map((element) => element.getBoundingClientRect())
  // Words can go over several lines, and it starts at the end of the last.
  const said = [...words.getClientRects()].at(-1) ?? words.getBoundingClientRect()
  const first = Math.max(lines[0].getBoundingClientRect().top, code.top)
  const last = Math.min(lines.at(-1)!.getBoundingClientRect().bottom, code.bottom)
  // In a narrow window the code is below the text.
  const isBeside = code.left >= text.right
  if (!isBeside || last <= first || said.bottom < text.top || said.bottom > text.bottom) {
    return undefined
  }
  return {
    from: { x: Math.round(said.right - left), y: Math.round(said.bottom - top) },
    edge: Math.round(text.right - left),
    x: code.left - left,
    top: Math.round(first - top),
    bottom: Math.round(last - top)
  }
}

export interface StrandProps {
  /** The words in the text, which are a link to lines that are shown. */
  readonly words: Element
}

/** Goes on from below some words to the lines that they are about. It says nothing that these two do not. */
export const Strand: FC<StrandProps> = ({ words }) => {
  const svg = useRef<SVGSVGElement>(null)
  const [ends, setEnds] = useState<Ends>()
  useLayoutEffect(() => {
    const around = svg.current!.parentElement!
    let frame = 0
    const now = () => {
      const next = measure(around, words)
      setEnds((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next))
    }
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(now)
    }
    now()
    const changes = new MutationObserver((records) => {
      if (records.some(({ target }) => !svg.current?.contains(target))) {
        later()
      }
    })
    changes.observe(around, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    const sizes = new ResizeObserver(later)
    for (const part of [around, ...around.children]) {
      sizes.observe(part)
    }
    around.addEventListener('scroll', later, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      sizes.disconnect()
      around.removeEventListener('scroll', later, { capture: true })
    }
  }, [words])
  const middle = ends && (ends.top + ends.bottom) / 2
  const bend = ends && (ends.x - ends.edge) * 0.6
  return (
    <svg ref={svg} aria-hidden className={styles.strand}>
      {ends && (
        <>
          <path
            d={`M${ends.from.x} ${ends.from.y}H${ends.edge}C${ends.edge + bend!} ${ends.from.y} ${ends.x - bend!} ${middle} ${ends.x} ${middle}`}
          />
          <rect x={ends.x} y={ends.top} width={3} height={ends.bottom - ends.top} />
        </>
      )}
    </svg>
  )
}
