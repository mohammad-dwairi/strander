import { act, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Canvas } from '@ipc/types/canvas'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { Writings } from '@records/item'
import { Board } from '../board'

const card = (id: string, x: number, y = 0): CanvasNode => ({
  type: 'text',
  id,
  x,
  y,
  width: 200,
  height: 80,
  colour: null,
  text: id
})

const canvas = (...nodes: CanvasNode[]): Canvas => ({ nodes, edges: [], background: 'dots' })

let now: Canvas

let view: ReturnType<typeof render>

const boardOf = (canvas: Canvas) => (
  <Board
    place={{ workspaceId: 'acme', projectId: null, id: 'flow' }}
    canvas={canvas}
    fresh={new Map()}
    onChange={keep}
    items={[]}
    writings={undefined as unknown as Writings}
    onOpen={() => undefined}
    onPresent={() => undefined}
  />
)

/** Shows another canvas, as a change of the person does it, and one of an app. */
const keep = (canvas: Canvas) => {
  now = canvas
  view.rerender(boardOf(canvas))
}

const node = (id: string) => now.nodes.find((node) => node.id === id)

const part = (id: string) => screen.getByRole('group', { name: `Card: ${id}` })

/** Drags over the board, and lets go once an app has changed the canvas. */
const dragDuring = (change: () => void, from: Element, more: object = {}) => {
  const at = { buttons: 1, clientX: 100, clientY: 40 }
  fireEvent.pointerDown(from, { button: 0, clientX: 0, clientY: 0 })
  fireEvent.pointerMove(window, { ...at, ...more })
  act(change)
  fireEvent.pointerUp(window, at)
}

const addThree = () => keep({ ...now, nodes: [...now.nodes, card('Three', 0, 400)] })

beforeEach(() => {
  now = canvas(card('One', 0), card('Two', 600))
  view = render(boardOf(now))
})

describe('a drag', () => {
  it('should move a card on the canvas as an app has left it', () => {
    dragDuring(addThree, part('One'))

    expect(node('One')).toMatchObject({ x: 100, y: 40 })
    expect(node('Three')).toMatchObject({ x: 0, y: 400 })
    fireEvent.keyDown(part('One'), { key: 'z', metaKey: true })
    expect(node('One')).toMatchObject({ x: 0, y: 0 })
    expect(node('Three')).toBeDefined()
  })

  it('should drag a copy off onto the canvas as an app has left it', () => {
    dragDuring(addThree, part('One'), { altKey: true })

    expect(now.nodes.map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [600, 0],
      [0, 400],
      [100, 40]
    ])
  })

  it('should resize a card on the canvas as an app has left it', () => {
    dragDuring(addThree, part('One').querySelector('[data-handle="se"]')!)

    expect(node('One')).toMatchObject({ width: 300, height: 120 })
    expect(node('Three')).toBeDefined()
  })

  it('should make what is drawn on the canvas as an app has left it', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add a group' }))
    dragDuring(addThree, screen.getByRole('group', { name: 'Board' }))

    expect(now.nodes.map(({ type }) => type)).toEqual(['text', 'text', 'text', 'group'])
  })

  describe('of a line', () => {
    const dot = () => part('One').querySelector('[data-dot="right"]')!

    beforeEach(() => {
      document.elementsFromPoint = () => [part('Two')]
    })

    afterEach(() => {
      document.elementsFromPoint = () => []
    })

    it('should be drawn on the canvas as an app has left it', () => {
      dragDuring(addThree, dot())

      expect(node('Three')).toBeDefined()
      expect(now.edges).toMatchObject([{ fromNode: 'One', toNode: 'Two' }])
    })

    it('should not be drawn to a card that an app has deleted', () => {
      dragDuring(() => keep(canvas(card('One', 0))), dot())

      expect(now.edges).toEqual([])
    })
  })
})

it('should write nothing in a new card for which there is no room', () => {
  keep(canvas(...Array.from({ length: 500 }, (_, at) => card(`${at}`, at))))
  const board = screen.getByRole('group', { name: 'Board' })
  fireEvent.keyDown(board, { key: 'a', metaKey: true })

  fireEvent.keyDown(board, { key: 'g', metaKey: true })

  expect(screen.getByText(/no more room/)).toBeTruthy()
  expect(screen.getByRole('toolbar', { name: 'Selection' })).toBeTruthy()
})

it('should undo the moves of one card by the keys at once, and those of another one alone', () => {
  const move = (id: string) => {
    fireEvent.pointerDown(part(id), { button: 0 })
    fireEvent.pointerUp(part(id))
    fireEvent.keyDown(part(id), { key: 'ArrowRight' })
    fireEvent.keyDown(part(id), { key: 'ArrowRight' })
  }
  move('One')
  move('Two')

  fireEvent.keyDown(part('Two'), { key: 'z', metaKey: true })

  expect(node('One')).toMatchObject({ x: 40 })
  expect(node('Two')).toMatchObject({ x: 600 })
})

describe('a paste', () => {
  const clip = (type: 'copy' | 'paste', words = '') => {
    let kept = words
    const clipboardData = {
      getData: () => kept,
      setData: (_type: string, words: string) => {
        kept = words
      }
    }
    const board = screen.getByRole('group', { name: 'Board' })
    fireEvent(board, createEvent[type](board, { clipboardData }))
    return kept
  }

  it('should say why a text is no card when it is too long for one', () => {
    clip('paste', 'x'.repeat(10_001))

    expect(now.nodes).toHaveLength(2)
    expect(screen.getByText(/too long for a card/)).toBeTruthy()
  })

  it('should leave the canvas as it is of cards that only show items of another place', () => {
    keep(canvas({ type: 'item', id: 'shown', x: 0, y: 0, width: 400, height: 400, colour: null, itemId: 'note' }))
    fireEvent.keyDown(screen.getByRole('group', { name: 'Board' }), { key: 'a', metaKey: true })
    const words = clip('copy')
    const other = canvas()
    keep(other)

    clip('paste', words)

    expect(now).toBe(other)
  })
})
