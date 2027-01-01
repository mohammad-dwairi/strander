import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { Lost, LostThing } from '../lost'
import { LostWords } from '../lost-words'

const things = (count: number, name: string): LostThing[] =>
  Array.from({ length: count }, (_, at) => ({ id: `${name}${at}`, icon: null, name: `${name} ${at + 1}` }))

const show = (lost: Partial<Lost>) =>
  render(<LostWords lost={{ running: [], unsaved: [], comments: [], questions: [], ...lost }} />).container

const list = (name: string) => screen.getByRole('list', { name })

describe('the question at closing', () => {
  it('should be one sentence for one thing', () => {
    expect(show({ unsaved: things(1, 'Plan') }).textContent).toBe(
      'What you typed last in “Plan 1” is not saved, and will be lost.'
    )
    expect(screen.queryByRole('list')).toBe(null)
  })

  it('should name the question that was not finished', () => {
    expect(show({ questions: things(1, 'How long') }).textContent).toContain('“How long 1” will be lost')
  })

  it('should have a line for each kind of thing', () => {
    show({ running: things(1, 'pnpm'), unsaved: things(2, 'Plan'), comments: things(1, 'Pay') })

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'A program still runs',
      'Not saved, and lost',
      'A comment that you did not send'
    ])
    expect(within(list('Not saved, and lost')).getAllByRole('listitem')).toHaveLength(2)
  })

  it('should have three things and more in a list that is reached with the keys, with their number', () => {
    show({ running: things(1, 'pnpm'), unsaved: things(14, 'Plan') })

    expect(screen.getByRole('heading', { name: 'Not saved, and lost 14' })).toBeTruthy()
    expect(within(list('Not saved, and lost')).getAllByRole('listitem')).toHaveLength(14)
    expect(list('Not saved, and lost').tabIndex).toBe(0)
    expect(list('A program still runs').tabIndex).toBe(-1)
  })
})
