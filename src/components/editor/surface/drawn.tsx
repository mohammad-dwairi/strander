import type { Command } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { memo, use } from 'react'

import { Icon } from '@components/controls'
import { Diagram } from '@components/diagram'
import { LiveContext } from '@components/links'
import { Markdown } from '@components/markdown'
import { changePart, replacePart } from '../commands'
import type { Level } from '../kinds'
import { nodes } from '../schema'
import type { Drawing } from './use-drawings'

export interface DrawnProps {
  readonly drawing: Drawing
  /** Where in the text it is drawn. */
  readonly place: HTMLElement
  readonly view?: EditorView
  readonly level: Level
}

/** Does something with the live part that is drawn in a place, if it is still there. */
const atPart = (view: EditorView, place: HTMLElement, command: (at: number) => Command) => {
  let found: number | undefined
  // At the top of the text or in a step.
  view.state.doc.descendants(({ type }, at) => {
    if (type === nodes.live && view.nodeDOM(at) === place) {
      found = at
    }
    return found === undefined
  })
  if (found !== undefined) {
    command(found)(view.state, view.dispatch)
  }
  view.focus()
}

/**
 * What the page draws in a place of the text. The text around it changes with every key, and it is drawn again only when
 * it changed itself: one can be a whole document or a tracker.
 */
export const Drawn = memo(({ drawing, place, view, level }: DrawnProps) => {
  const live = use(LiveContext)
  if (typeof drawing === 'string') {
    return <Markdown text={drawing} level={level} />
  }
  if ('table' in drawing) {
    return drawing.table
  }
  if ('diagram' in drawing) {
    return <Diagram text={drawing.diagram} />
  }
  if ('icon' in drawing) {
    return <Icon name={drawing.icon} />
  }
  return live?.draw(drawing, {
    onChange: (href, form) => view && atPart(view, place, (at) => changePart(at, href, form)),
    onReplace: () =>
      void live.choose(drawing.href).then((link) => {
        if (link && view && !view.isDestroyed) {
          atPart(view, place, (at) => replacePart(at, link))
        }
      })
  })
})
