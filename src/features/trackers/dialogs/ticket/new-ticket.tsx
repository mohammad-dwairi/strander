import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Choices, Dialog, TextField } from '@components/controls'
import type { Priority } from '@ipc/types/priority'
import type { TicketKind } from '@ipc/types/ticket-kind'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TrackerAt } from '@ipc/types/tracker-at'
import {
  KindMark,
  kindMeans,
  priorities,
  PriorityMark,
  priorityWords,
  ticketWords,
  useTicketTask,
  workKinds
} from '@records/tracker'
import { errorWords } from '@records/words'
import { MOST_TITLE } from '../../ticket'

export interface NewTicketProps {
  readonly at: TrackerAt
  /** What it starts as, before the person says something else. */
  readonly kind: TicketKind
  /** What else it starts with when it is no epic. */
  readonly properties: readonly TicketProperty[]
  /** What it says from the start, as Markdown. */
  readonly description?: string
  readonly onCreated: (id: string) => void
  readonly onClose: () => void
}

const newKinds: readonly TicketKind[] = [...workKinds, 'epic']

/** The priority that it starts with: that of the lane where it was asked for, or the usual one. */
const priorityIn = (properties: readonly TicketProperty[]): Priority =>
  properties.find((one) => one.name === 'priority')?.value ?? 'medium'

/** Asks for a new item, or for an epic that items are put into. */
export const NewTicket: FC<NewTicketProps> = ({ at, kind: firstKind, properties, description, onCreated, onClose }) => {
  const [id] = useState(() => newId())
  const [kind, setKind] = useState(firstKind)
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState(() => priorityIn(properties))
  const task = useTicketTask(at)
  return (
    <Dialog
      title={firstKind === 'epic' ? 'New epic' : 'New item'}
      sign={{ icon: 'tracker', of: 'tracker' }}
      about={
        firstKind === 'epic'
          ? 'A large piece of work, which other items are put into.'
          : 'One piece of work, which moves over the board until it is done.'
      }
      action="Create"
      isPending={task.isPending}
      problem={errorWords(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id,
            do: 'create',
            description,
            start: { kind, title: title.trim(), partOf: null },
            properties:
              kind === 'epic'
                ? []
                : [...properties.filter(({ name }) => name !== 'priority'), { name: 'priority', value: priority }]
          },
          { onSuccess: () => onCreated(id) }
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Title"
        placeholder={kind === 'epic' ? 'What do its items work toward?' : 'What needs doing?'}
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : 'Give it a title.')}
        maxLength={MOST_TITLE}
        autoFocus
      />
      <Choices
        label="Type"
        value={kind}
        onChange={setKind}
        choices={newKinds.map((id) => ({ id, name: ticketWords[id], icon: <KindMark kind={id} /> }))}
        help={kindMeans[kind]}
      />
      {kind !== 'epic' && (
        <Choices
          label="Priority"
          value={priority}
          onChange={setPriority}
          choices={priorities.map((id) => ({ id, name: priorityWords[id], icon: <PriorityMark priority={id} /> }))}
        />
      )}
    </Dialog>
  )
}
