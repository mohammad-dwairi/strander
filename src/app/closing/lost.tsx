import type { ReactNode } from 'react'

import { Icon } from '@components/controls'
import { type CodeFiles, FileIcon, nameOf } from '@records/codebase'
import { isUnsaved, KindIcon, type Writings } from '@records/item'
import { programsIn, type Terminals } from '@records/terminal'
import { isTicketUnsaved, type TicketWritings } from '@records/tracker'

export interface Typed {
  readonly writings: Writings
  readonly codeFiles: CodeFiles
  readonly ticketWritings: TicketWritings
}

export interface LostThing {
  readonly id: string
  readonly icon: ReactNode
  readonly name: string
  /** Where it is, such as the folder of a file. */
  readonly place?: string
}

/** What ends with the window, by its kind. */
export interface Lost {
  /** The programs that run in its terminals, each with the name of its terminal. */
  readonly running: readonly LostThing[]
  readonly unsaved: readonly LostThing[]
  /** The tickets with a comment that was not sent. */
  readonly comments: readonly LostThing[]
}

export const unsavedIn = ({ writings, codeFiles, ticketWritings }: Typed): readonly LostThing[] => [
  ...[...writings.all()]
    .filter(([, writing]) => isUnsaved(writing))
    .map(([id, { saved }]) => ({ id, icon: <KindIcon kind={saved.content.kind} />, name: saved.title })),
  ...[...codeFiles.all()]
    .filter(([, file]) => file.isUnsaved)
    .map(([id, { path }]) => ({
      id,
      icon: <FileIcon name={nameOf(path)} />,
      name: nameOf(path),
      place: path.slice(0, path.lastIndexOf('/') + 1).replace(/\/$/, '')
    })),
  ...[...ticketWritings.all()]
    .filter(([, writing]) => isTicketUnsaved(writing))
    .map(([id, { saved }]) => ({ id, icon: <Icon name="tracker" />, name: saved.title }))
]

export const runningIn = async (terminals: Terminals): Promise<readonly LostThing[]> => {
  const { list } = terminals.state()
  const programs = await programsIn(list.map(({ id }) => id))
  return programs.map(({ id, program }) => ({
    id,
    icon: <Icon name="terminal" />,
    name: program ?? 'A program',
    place: list.find((one) => one.id === id)?.name
  }))
}

export const commentsIn = ({ ticketWritings }: Typed): readonly LostThing[] =>
  [...ticketWritings.comments().keys()].map((id) => ({
    id,
    icon: <Icon name="tracker" />,
    name: ticketWritings.all().get(id)?.saved.title ?? 'An item of a tracker'
  }))
