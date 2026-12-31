import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState
} from 'react'

import { type ActionId, actionIn } from '@components/keymap'
import { namedIn, type Place, useGlide } from '@components/motion'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { moveInto, type Target, type TicketTask, type Work } from '@records/tracker'
import { TicketMenu } from '../ticket-menu'
import { useTicketDrag } from './use-ticket-drag'

export interface MoveTicketsOptions {
  readonly work: Work
  /** The lists on screen, from the top to the bottom. */
  readonly targets: readonly Target[]
  /** The target beside another one that the keys lead to at the left and the right, where there is any. */
  readonly beside?: (targetId: string, by: 1 | -1) => string | undefined
  /** Draws the ticket that is dragged. Without it, its name goes with the pointer. */
  readonly drawn?: (ticket: TicketSummary) => ReactNode
  readonly onTask: (id: string, task: TicketTask) => void
  readonly onOpen: (id: string) => void
  readonly onOpenTab: (id: string) => void
  readonly onDelete: (ticket: TicketSummary) => void
}

/** What the element of a ticket gets, so that it is opened, dragged, moved by the keys, and has its menu. */
export type TicketHandlers = ReturnType<ReturnType<typeof useMoveTickets>['handlers']>

/** Moves the tickets of a view between its lists: with the pointer, with the keys, and from their menu. */
export const useMoveTickets = ({
  work,
  targets,
  beside,
  drawn,
  onTask,
  onOpen,
  onOpenTab,
  onDelete
}: MoveTicketsOptions) => {
  const [menu, setMenu] = useState<{ id: string; x: number; y: number }>()
  const byId = new Map(targets.map((target) => [target.id, target]))
  const change = (id: string, targetId: string, at: number) => {
    const target = byId.get(targetId)
    return target && moveInto(work, target, id, at)
  }
  // On a board the whole card moves, with what stands on it beside the button.
  const note = useGlide(
    () => new Map([...namedIn(document, 'ticket-id')].map(([id, ticket]) => [id, ticket.closest('li') ?? ticket]))
  )
  const put = (id: string, targetId: string, at: number, from?: Place) => {
    const moved = change(id, targetId, at)
    if (moved) {
      note(from && { name: id, at: from })
      onTask(id, { do: 'arrange', ...moved })
    }
    return moved !== undefined
  }
  const drag = useTicketDrag({
    canDrop: (id, targetId, at) => change(id, targetId, at) !== undefined,
    onDrop: put,
    drawn:
      drawn &&
      ((id) => {
        const ticket = work.ticket(id)
        return ticket && drawn(ticket)
      })
  })

  /** The ticket that the keys moved is another element once it stands elsewhere, which takes the focus then. */
  const moving = useRef<string>(undefined)
  useLayoutEffect(() => {
    if (!moving.current) {
      return
    }
    document.querySelector<HTMLElement>(`[data-ticket-id="${moving.current}"]`)?.focus()
    moving.current = undefined
  }, [work])

  const step = (id: string, target: Target, action: ActionId) => {
    const at = target.tickets.findIndex((ticket) => ticket.id === id)
    if (action === 'moveUp' || action === 'moveDown') {
      const to = at + (action === 'moveUp' ? -1 : 1)
      return to >= 0 && to < target.tickets.length && put(id, target.id, to)
    }
    const next = beside?.(target.id, action === 'moveLeft' ? -1 : 1)
    if (!next) {
      return false
    }
    return put(id, next, byId.get(next)?.tickets.length ?? 0)
  }

  const openMenu = (id: string, x: number, y: number) => setMenu({ id, x, y })
  const chosen = work.ticket(menu?.id)

  return {
    handlers: (ticket: TicketSummary, target: Target) => {
      const { id, title } = ticket
      return {
        'data-ticket-id': id,
        'data-keys': 'tickets',
        onPointerDown: (event: PointerEvent<HTMLElement>) => drag.onPointerDown(event, id, title),
        onClick: ({ detail }: MouseEvent) => {
          // A click of Return or Space has no press before it, and its detail is 0.
          if (detail === 0 || !drag.isEndOfDrag()) {
            onOpen(id)
          }
        },
        onContextMenu: (event: MouseEvent) => {
          event.preventDefault()
          openMenu(id, event.clientX, event.clientY)
        },
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
          const { key, shiftKey } = event
          if (key === 'ContextMenu' || (key === 'F10' && shiftKey)) {
            event.preventDefault()
            const { left, bottom } = event.currentTarget.getBoundingClientRect()
            return openMenu(id, left, bottom)
          }
          const action = actionIn('tickets', event)
          if (!action) {
            return
          }
          event.preventDefault()
          if (step(id, target, action)) {
            moving.current = id
          }
        }
      }
    },
    /** What is drawn over the view: the ticket that is dragged, and an open menu. */
    over: (
      <>
        {drag.over}
        {menu && chosen && (
          <TicketMenu
            work={work}
            ticket={chosen}
            at={menu}
            onClose={() => setMenu(undefined)}
            onArrange={(properties) => onTask(chosen.id, { do: 'arrange', properties })}
            onOpenTab={() => onOpenTab(chosen.id)}
            onDelete={() => onDelete(chosen)}
          />
        )}
      </>
    )
  }
}
