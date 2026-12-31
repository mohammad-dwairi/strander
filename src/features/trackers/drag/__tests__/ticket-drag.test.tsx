import { fireEvent, render, screen } from '@testing-library/react'
import type { FC } from 'react'
import { expect, it, vi } from 'vitest'

import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { Target, Work } from '@records/tracker'
import { useMoveTickets } from '../use-move-tickets'
import { useTicketDrag } from '../use-ticket-drag'

it('should take the whole ticket along at the place where it is held, where it is drawn', () => {
  document.elementFromPoint = () => screen.getByRole('list')
  const Tickets: FC = () => {
    const drag = useTicketDrag({ canDrop: () => true, onDrop: vi.fn(), drawn: (id) => <p>The card of {id}</p> })
    return (
      <>
        <ul data-target="todo">
          <li data-ticket-id="a" onPointerDown={(event) => drag.onPointerDown(event, 'a', 'Faster checkout')}>
            Faster checkout
          </li>
          <li data-ticket-id="b">Fewer steps</li>
        </ul>
        {drag.over}
      </>
    )
  }
  render(<Tickets />)
  const ticket = screen.getAllByRole('listitem')[0]
  ticket.getBoundingClientRect = () => new DOMRect(100, 200, 224, 125)

  fireEvent.pointerDown(ticket, { button: 0, clientX: 110, clientY: 230 })
  fireEvent.pointerMove(window, { buttons: 1, clientX: 150, clientY: 260 })

  const { left, top, width } = screen.getByText('The card of a').parentElement!.style
  expect([left, top, width]).toEqual(['140px', '230px', '224px'])
  fireEvent.pointerUp(window)
  expect(screen.queryByText('The card of a')).toBeNull()
})

it('should draw the tickets once while one is dragged, and its name wherever the pointer is', () => {
  // Nothing is laid out here, so the list is under the pointer wherever that is.
  document.elementFromPoint = () => screen.getByRole('list')
  const onDrop = vi.fn()
  let drawn = 0
  const Tickets: FC = () => {
    const drag = useTicketDrag({ canDrop: () => true, onDrop })
    drawn += 1
    return (
      <>
        <ul data-target="todo">
          <li data-ticket-id="a" onPointerDown={(event) => drag.onPointerDown(event, 'a', 'Faster checkout')}>
            Faster checkout
          </li>
          <li data-ticket-id="b">Fewer steps</li>
        </ul>
        {drag.over}
      </>
    )
  }
  render(<Tickets />)
  const before = drawn

  fireEvent.pointerDown(screen.getAllByRole('listitem')[0], { button: 0, clientX: 10, clientY: 10 })
  for (const clientY of [30, 50, 70]) {
    fireEvent.pointerMove(window, { buttons: 1, clientX: 10, clientY })
  }

  const name = screen.getAllByText('Faster checkout')[1]
  expect(name.style.top).toBe('70px')
  expect(drawn).toBe(before)

  fireEvent.pointerUp(window, { clientX: 10, clientY: 70 })

  expect(onDrop).toHaveBeenCalledWith('a', 'todo', 1, { left: 0, top: 60 })
  expect(screen.getAllByText('Faster checkout')).toHaveLength(1)
})

it('should open a ticket by the keys after a drag, and not by the click that ends one', () => {
  document.elementFromPoint = () => screen.getByRole('list')
  const onOpen = vi.fn()
  const ticket = { id: 'a', title: 'Faster checkout' } as TicketSummary
  const target: Target = { id: 'todo', tickets: [ticket], change: () => [] }
  const work = { tickets: [ticket], ticket: () => undefined } as Partial<Work> as Work
  const Tickets: FC = () => {
    const { handlers, over } = useMoveTickets({
      ...{ work, targets: [target], onOpen },
      ...{ onTask: vi.fn(), onOpenTab: vi.fn(), onDelete: vi.fn() }
    })
    return (
      <>
        <ul data-target="todo">
          <li>
            <button {...handlers(ticket, target)}>Faster checkout</button>
          </li>
        </ul>
        {over}
      </>
    )
  }
  render(<Tickets />)
  const button = screen.getByRole('button')

  fireEvent.pointerDown(button, { button: 0, clientX: 10, clientY: 10 })
  fireEvent.pointerMove(window, { buttons: 1, clientX: 10, clientY: 50 })
  fireEvent.pointerUp(window)
  fireEvent.click(button, { detail: 1 })
  expect(onOpen).not.toHaveBeenCalled()

  fireEvent.click(button, { detail: 0 })
  expect(onOpen).toHaveBeenCalledWith('a')
})
