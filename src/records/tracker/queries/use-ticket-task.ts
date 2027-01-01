import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { Board } from '@ipc/types/board'
import type { TicketSpot } from '@ipc/types/ticket-spot'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { withProperties, withSpot } from '../work'
import { boardKey, readAll, ticketKey, type TicketTask, write } from './cache'

/** The end of the order of a tracker. */
const last: TicketSpot = { beforeId: null }

const send = async (tracker: TrackerAt, id: string, task: TicketTask) => {
  const of = { tracker, ticketId: id }
  switch (task.do) {
    case 'create': {
      const ticket = await call('create_ticket', {
        tracker,
        id,
        start: task.start,
        properties: [...(task.properties ?? [])],
        spot: task.spot ?? last
      })
      const { revision, title } = ticket.summary
      return task.description
        ? call('change_ticket', { tracker, id, revision, text: { title, description: task.description } })
        : ticket
    }
    case 'arrange':
      return call('arrange_ticket', {
        tracker,
        id,
        properties: [...(task.properties ?? [])],
        spot: task.spot ?? null
      })
    case 'add-criterion':
      return call('add_criterion', {
        ...of,
        id: task.criterionId,
        text: task.text
      })
    case 'change-criterion':
      return call('change_criterion', {
        ...of,
        id: task.criterionId,
        text: task.text,
        isDone: task.isDone
      })
    case 'delete-criterion':
      return call('delete_criterion', { ...of, id: task.criterionId })
    case 'add-comment':
      return call('add_comment', {
        ...of,
        id: task.commentId,
        text: task.text
      })
    case 'change-comment':
      return call('change_comment', {
        ...of,
        id: task.commentId,
        revision: task.revision,
        text: task.text
      })
    case 'delete-comment':
      return call('delete_comment', {
        ...of,
        id: task.commentId,
        revision: task.revision
      })
    case 'link':
      return call('link_ticket', {
        ...of,
        itemId: task.itemId,
        isLinked: task.isLinked
      })
    case 'unlink-pull-request':
      return call('unlink_pull_request', { ...of, id: task.linkId })
  }
}

/** Does something to a ticket. What only moves or changes a choice is on screen at once, and goes back after a refusal. */
export const useTicketTask = (at: TrackerAt) => {
  const cache = useQueryClient()
  const queryKey = boardKey(at)
  return useMutation({
    // One after another, so that the last one wins.
    scope: { id: `tracker-${at.id}` },
    mutationKey: ['ticket-task', at.id],
    mutationFn: ({ id, ...task }: TicketTask & { readonly id: string }) => send(at, id, task),
    onMutate: async (task) => {
      if (task.do !== 'arrange') {
        return
      }
      await cache.cancelQueries({ queryKey })
      const { id, properties = [], spot } = task
      cache.setQueryData<Board>(queryKey, (board) => {
        if (!board) {
          return
        }
        const changed = board.tickets.map((ticket) => (ticket.id === id ? withProperties(ticket, properties) : ticket))
        return {
          ...board,
          tickets: [...(spot ? withSpot(changed, id, spot) : changed)]
        }
      })
    },
    onSuccess: (ticket) => {
      cache.setQueryData(ticketKey(at, ticket.summary.id), ticket)
      // Until the last of them is made, its answer would put the ones after it back for a moment.
      if (cache.isMutating({ mutationKey: ['ticket-task', at.id] }) > 1) {
        return
      }
      void write(cache, at, ticket)
      // The answers that were passed over may have moved other tickets.
      void cache.invalidateQueries({ queryKey })
    },
    onError: () => readAll(cache, at)
  })
}
