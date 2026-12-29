import { fireEvent, render, screen } from '@testing-library/react'
import type { FC } from 'react'
import { expect, it, vi } from 'vitest'

import { useTicketDrag } from '../use-ticket-drag'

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

  expect(onDrop).toHaveBeenCalledWith('a', 'todo', 1)
  expect(screen.getAllByText('Faster checkout')).toHaveLength(1)
})
