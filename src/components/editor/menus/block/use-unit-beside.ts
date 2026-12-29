import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { useEffect, useState } from 'react'

import type { Unit } from '../../schema'
import { scaleOf } from '../../view'
import { middleOf, unitBeside } from './unit-beside'

/** The block that the pointer is on, and the height of its first line on the page. While `isHeld`, it stays the same. */
export const useUnitBeside = (view: EditorView, state: EditorState, isHeld: boolean) => {
  const [beside, setBeside] = useState<{ unit: Unit; top: number }>()
  useEffect(() => {
    if (isHeld) {
      return
    }
    const page = view.dom.parentElement!.parentElement!
    const find = (event: PointerEvent) => {
      if (event.buttons > 0) {
        return
      }
      const found = unitBeside(view, event.clientY)
      const middle = found && middleOf(view, found)
      if (!found || middle === undefined) {
        return setBeside(undefined)
      }
      const top = (middle - page.getBoundingClientRect().top) / scaleOf(page)
      setBeside((before) =>
        before?.unit.node === found.node && before.unit.at === found.at && before.top === top
          ? before
          : { unit: found, top }
      )
    }
    const leave = () => setBeside(undefined)
    page.addEventListener('pointermove', find)
    page.addEventListener('pointerleave', leave)
    return () => {
      page.removeEventListener('pointermove', find)
      page.removeEventListener('pointerleave', leave)
    }
  }, [view, isHeld])
  const { doc } = state
  // `nodeAt` throws for a place behind the end, where the block was when the text got much shorter.
  const isThere = beside && beside.unit.at < doc.content.size && doc.nodeAt(beside.unit.at) === beside.unit.node
  return {
    // What is typed changes the places of the blocks, and takes the handle away until the pointer moves again.
    beside: isThere ? beside : undefined,
    forget: () => setBeside(undefined)
  }
}
