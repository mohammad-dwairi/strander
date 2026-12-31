import { type FC, useLayoutEffect, useRef, useState } from 'react'

import styles from './strand.module.css'

/** Where the open step stands, and the lines that it is about, as far as both are in sight. */
interface Ends {
  readonly from: { readonly x: number; readonly y: number }
  readonly x: number
  readonly top: number
  readonly bottom: number
}

const measure = (around: HTMLElement): Ends | undefined => {
  const { left, top } = around.getBoundingClientRect()
  const dot = around.querySelector('[data-dot=now]')
  const column = dot?.closest('section')?.firstElementChild
  const lines = [...around.querySelectorAll('.cm-focusLine')]
  const pane = lines[0]?.closest('.cm-editor')
  if (!dot || !column || !pane) {
    return undefined
  }
  const [step, steps, code] = [dot, column, pane].map((element) => element.getBoundingClientRect())
  const first = Math.max(lines[0].getBoundingClientRect().top, code.top)
  const last = Math.min(lines.at(-1)!.getBoundingClientRect().bottom, code.bottom)
  const y = step.top + step.height / 2
  if (last <= first || y < steps.top || y > steps.bottom) {
    return undefined
  }
  return {
    from: { x: steps.right - left, y: Math.round(y - top) },
    x: code.left - left,
    top: Math.round(first - top),
    bottom: Math.round(last - top)
  }
}

export interface StrandProps {
  /** Whether the lines are not what the step was written about. */
  readonly isChanged: boolean
}

/** How far the strand bends into both sides of the edge between them. */
const BEND = 12

/** Leads the eye from the open step to its lines. It says nothing that the two do not. */
export const Strand: FC<StrandProps> = ({ isChanged }) => {
  const svg = useRef<SVGSVGElement>(null)
  const [ends, setEnds] = useState<Ends>()
  useLayoutEffect(() => {
    const around = svg.current!.parentElement!
    let frame = 0
    const now = () => {
      const next = measure(around)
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
  }, [])
  const middle = ends && (ends.top + ends.bottom) / 2
  return (
    <svg ref={svg} aria-hidden data-changed={isChanged || undefined} className={styles.strand}>
      {ends && (
        <>
          <path
            d={`M${ends.from.x - BEND} ${ends.from.y}C${ends.x + BEND / 2} ${ends.from.y} ${ends.x - BEND / 2} ${middle} ${ends.x} ${middle}`}
          />
          <rect x={ends.x} y={ends.top} width={3} height={ends.bottom - ends.top} />
        </>
      )}
    </svg>
  )
}
