import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { boundsOf, type Ids, type Point } from '@records/canvas'
import type { Tool } from '../../controls'
import type { BoardProps } from '../board-props'
import { type Spot, still } from './live'
import { shownCanvas } from './shown-canvas'
import { useHistory } from './use-history'
import { useView } from './use-view'

/** Nothing is selected. */
export const NONE: Ids = new Set()

/** The text of the board that is written. */
export interface Editing {
  readonly id: string
  /** Where on the screen it was pressed for that. */
  readonly at?: Point
  /** The end of the line whose label there is written, and nothing for the label in its middle. */
  readonly end?: 'from' | 'to'
}

/** Why something was not put on the board: this has no more room, or a text is too long for a card. */
export type Refused = 'full' | 'long'

export type BoardState = ReturnType<typeof useBoardState>

/** All that a board knows while it is on screen, beside the canvas that is kept. */
export const useBoardState = (props: BoardProps) => {
  const { place, canvas: saved, onChange, items } = props
  const board = useRef<HTMLDivElement>(null)
  /** What the keys do now, which changes nothing on screen. */
  const isSpace = useRef(false)
  /** Whether the text that is written has use for the key that was pressed. */
  const isForText = useRef(false)
  /** Whether the focus moves by the key for it. */
  const isTabbing = useRef(false)
  /** Whether the last thing that was pressed is a key. */
  const isByKey = useRef(false)
  /** The same as `isSpace`, for the look of the pointer. */
  const [isSpaceHeld, setSpaceHeld] = useState(false)
  const [tool, setTool] = useState<Tool>('select')
  const [isShapesOpen, setShapesOpen] = useState(false)
  const [live, setLive] = useState(still)
  const [chosen, setChosen] = useState(NONE)
  const [editing, setEditing] = useState<Editing>()
  const [isDescribing, setDescribing] = useState(false)
  const [menu, setMenu] = useState<{ at: Point; spot: Spot }>()
  const [picking, setPicking] = useState<Spot>()
  const [refused, setRefused] = useState<Refused>()
  const history = useHistory(saved, onChange)
  /** What is kept by now, for what began before: an app can change the canvas during a drag. */
  const latest = useRef({ saved, history })
  useLayoutEffect(() => {
    latest.current = { saved, history }
  })
  const boardView = useView(place.id, board, boundsOf(saved.nodes), isSpace)
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  const shown = shownCanvas(live.canvas ?? saved, chosen, itemsById, boardView)
  const isThere = (id: string) => shown.byId.has(id) || shown.edges.some((edge) => edge.id === id)
  return {
    ...props,
    ...boardView,
    ...shown,
    /** The canvas that is kept, and not what is dragged. */
    saved,
    board,
    isSpace,
    isForText,
    isTabbing,
    isByKey,
    isSpaceHeld,
    setSpaceHeld,
    tool,
    setTool,
    isShapesOpen,
    setShapesOpen,
    live,
    setLive,
    setChosen,
    /** Nothing once what was written is gone, or where a new card found no room. */
    editing: editing && isThere(editing.id) ? editing : undefined,
    setEditing,
    isDescribing,
    setDescribing,
    menu,
    setMenu,
    picking,
    setPicking,
    refused,
    setRefused,
    history,
    latest
  }
}
