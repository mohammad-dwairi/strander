import { type FC, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import styles from './cable.module.css'
import { strandsOf } from './strands'

/** One live part in the document: the name of its colour, and how far down it is. */
interface Knot {
  readonly colour: string
  readonly y: number
}

const isSame = (one: readonly Knot[], other: readonly Knot[]) =>
  one.length === other.length &&
  one.every(({ colour, y }, at) => {
    const beside = other[at]
    return colour === beside.colour && y === beside.y
  })

/** Where the live parts stand in what is around the cable. */
const knotsIn = (around: HTMLElement): readonly Knot[] => {
  const { top } = around.getBoundingClientRect()
  return [...around.querySelectorAll<HTMLElement>('[data-knot]')].map((part) => {
    const { top: from, height } = part.firstElementChild!.getBoundingClientRect()
    return {
      colour: part.dataset.knot!,
      y: Math.round(from - top + height / 2)
    }
  })
}

/** How far before its end a strand begins to have its colour, and has all of it. */
const COLOURING = [120, 14]

/** The brighter colour that strands have, or else that of what it leads to, such as of a project. */
const colourOf = ({ colour }: Knot) => `var(--strand-${colour}, var(--${colour}))`

/**
 * The cable down the side of a document, for one that has it: a strand for each thing that the document
 * shows, which goes to where that stands and gets the colour of its kind there. It says nothing that the text does not.
 */
export const Cable: FC = () => {
  const id = useId()
  const svg = useRef<SVGSVGElement>(null)
  const [knots, setKnots] = useState<readonly Knot[]>([])
  const [lit, setLit] = useState(-1)

  useLayoutEffect(() => {
    const around = svg.current!.parentElement!
    let frame = 0
    const measure = () => {
      const now = knotsIn(around)
      setKnots((before) => (isSame(before, now) ? before : now))
    }
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const onPointer = ({ target }: PointerEvent) => {
      const part = target instanceof Element ? target.closest('[data-knot]') : null
      setLit(part ? [...around.querySelectorAll('[data-knot]')].indexOf(part) : -1)
    }
    const onLeave = () => setLit(-1)
    measure()
    // A part moves when it is written above it, and when another one has read what it shows.
    const changes = new MutationObserver((records) => {
      if (records.some(({ target }) => !svg.current?.contains(target))) {
        later()
      }
    })
    changes.observe(around, {
      childList: true,
      characterData: true,
      subtree: true
    })
    const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(later)
    sizes?.observe(around)
    around.addEventListener('pointerover', onPointer)
    around.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      sizes?.disconnect()
      around.removeEventListener('pointerover', onPointer)
      around.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const strands = useMemo(() => strandsOf(knots.map(({ y }) => y)), [knots])
  return (
    <svg ref={svg} aria-hidden data-cable className={styles.cable}>
      <defs>
        {knots.map((knot, strand) => (
          <linearGradient
            key={strand}
            id={`${id}${strand}`}
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={knot.y - COLOURING[0]}
            x2={0}
            y2={knot.y - COLOURING[1]}
          >
            <stop offset={0} stopOpacity={0} style={{ stopColor: colourOf(knot) }} />
            <stop offset={1} style={{ stopColor: colourOf(knot) }} />
          </linearGradient>
        ))}
      </defs>
      <g data-dim={lit in knots || undefined} className={styles.all}>
        {strands.map((d, strand) => (
          <g key={strand}>
            <path d={d} className={styles.quiet} />
            <path d={d} data-strand stroke={`url(#${id}${strand})`} />
          </g>
        ))}
      </g>
      {lit in knots && <path d={strands[lit]} style={{ stroke: colourOf(knots[lit]) }} />}
    </svg>
  )
}
