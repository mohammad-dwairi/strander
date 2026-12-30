import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { AgentWork } from '@features/agents/work/agent-work'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { LinkedPulls } from '@records/pull-request'
import { workOf } from '@records/tracker/work'
import { TicketCard } from '../ticket-card'

const ticket = (id: string, more: Partial<TicketSummary> = {}): TicketSummary => ({
  ...{ id, number: Number(id), revision: 1, kind: 'story', title: `Title ${id}`, parentId: null, columnId: 'doing' },
  ...{ sprintId: null, priority: 'medium', labels: [], points: 5, due: null, colour: null, place: id },
  ...{ criteriaDone: 0, criteriaCount: 0, commentCount: 0, linkCount: 0, pullRequests: [] },
  ...{ createdAt: '', updatedAt: '' },
  ...more
})

const link = (number: number) => ({ id: String(number), codebaseId: 'c', repository: 'acme/shop', number })

const show = (one: TicketSummary, others: readonly TicketSummary[] = [], app?: string) => {
  const work = workOf({
    tracker: {
      ...{ id: 't', revision: 1, key: 'PAY', createdAt: '', updatedAt: '' },
      details: { name: 'Payments', usesSprints: true },
      columns: [
        { id: 'doing', name: 'Doing', meaning: 'doing' },
        { id: 'done', name: 'Done', meaning: 'done' }
      ]
    },
    sprints: [],
    tickets: [one, ...others]
  })
  const onOpenPull = vi.fn()
  const pulls: LinkedPulls = {
    title: () => undefined,
    said: ({ number }) => (number === 51 ? { tone: 'good', icon: 'check', words: 'Approved' } : undefined),
    opens: () => onOpenPull
  }
  const onOpen = vi.fn()
  render(
    <AgentWork
      value={
        { done: [], claims: app ? [{ ticketId: one.id, app }] : [], now: new Date('2026-12-29T12:00:00') } as never
      }
    >
      <TicketCard
        work={work}
        ticket={one}
        today="2026-12-29"
        isOpen={false}
        showsEpic
        pulls={pulls}
        handlers={{ onClick: onOpen } as never}
      />
    </AgentWork>
  )
  return { onOpen, onOpenPull }
}

const tooltip = async (over: HTMLElement) => {
  fireEvent.pointerEnter(over)
  return (await screen.findByRole('tooltip')).textContent
}

it('should have a place for what there is room for, and tell the rest while the pointer rests on it', async () => {
  const labels = ['checkout', 'speed', 'shops']
  show(ticket('2', { labels, due: '2027-01-12', parentId: '9' }), [
    ticket('9', { kind: 'epic', title: 'Pay faster' }),
    ticket('3', { kind: 'subtask', parentId: '2', columnId: 'done' }),
    ticket('4', { kind: 'subtask', parentId: '2' })
  ])
  const card = within(screen.getByRole('button'))
  card.getByText('Pay faster')
  card.getByText('12 Jan')
  card.getByLabelText('1 of 2 subtasks done')
  card.getByText('checkout')
  // Beside a day there is room for one.
  expect(card.queryByText('speed')).toBeNull()

  expect(await tooltip(card.getByText('+2').parentElement!)).toBe('checkout, speed, shops')
})

it('should show two labels where there is nothing else in their line', () => {
  show(ticket('2', { labels: ['checkout', 'speed', 'shops'] }))
  screen.getByText('checkout')
  screen.getByText('speed')
  screen.getByText('+1')
})

it('should lead to the first pull request apart from the ticket, and tell of them all', async () => {
  const { onOpen, onOpenPull } = show(ticket('2', { pullRequests: [link(51), link(48)] }))
  const pull = screen.getByRole('button', { name: 'Pull request #51 approved, Pull request #48' })
  expect(pull.textContent).toBe('#51 +1')
  fireEvent.click(pull)
  expect(onOpenPull).toHaveBeenCalledOnce()
  expect(onOpen).not.toHaveBeenCalled()
  expect(await tooltip(within(pull).getByText('#51 +1'))).toBe('Pull request #51 approved, Pull request #48')
})

it('should name the app that has it, until it is done', () => {
  show(ticket('2'), [], 'Codex (Tester)')
  expect(screen.getByRole('img', { name: 'Codex (Tester) has it' }).textContent).toBe('Codex (Tester)')
})

it('should not name an app that had it once it is done', () => {
  show(ticket('2', { columnId: 'done' }), [], 'Codex (Tester)')
  expect(screen.queryByText('Codex (Tester)')).toBeNull()
})
