import type { ReactNode } from 'react'

import type { Typed } from '@app/typed'
import { Icon } from '@components/controls'
import { FileIcon, nameOf } from '@records/codebase'
import { isUnsaved, KindIcon } from '@records/item'
import { areInstructionsUnsaved } from '@records/project'
import { listRunning, programsIn, type Terminals } from '@records/terminal'
import { isTicketUnsaved } from '@records/tracker'
import { saveAll } from './save-all'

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
  /** The questions that were not asked, and those with an answer that was not decided. */
  readonly questions: readonly LostThing[]
}

export const countOf = ({ running, unsaved, comments, questions }: Lost) =>
  running.length + unsaved.length + comments.length + questions.length

const unsavedIn = ({ writings, codeFiles, ticketWritings, instructionWritings }: Typed): readonly LostThing[] => [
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
    .map(([id, { saved }]) => ({ id, icon: <Icon name="tracker" />, name: saved.title })),
  ...[...instructionWritings.all()]
    .filter(([, writing]) => areInstructionsUnsaved(writing))
    .map(([id, { saved }]) => ({ id, icon: <Icon name="instructions" />, name: saved.title }))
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

/** The same of every window, for when all of them end. One of another window has the title of that in place of its terminal's name. */
export const runningInAll = async (terminals: Terminals): Promise<readonly LostThing[]> => {
  const here = await runningIn(terminals)
  const all = await listRunning().catch(() => [])
  const elsewhere = all.filter(({ window }) => window !== null)
  return [
    ...here,
    ...elsewhere.map(({ id, program, window }) => ({
      id,
      icon: <Icon name="terminal" />,
      name: program ?? 'A program',
      place: window ?? undefined
    }))
  ]
}

const commentsIn = ({ ticketWritings }: Typed): readonly LostThing[] =>
  [...ticketWritings.comments().keys()].map((id) => ({
    id,
    icon: <Icon name="tracker" />,
    name: ticketWritings.all().get(id)?.saved.title ?? 'An item of a tracker'
  }))

const questionsIn = ({ questionDrafts }: Typed): readonly LostThing[] =>
  questionDrafts.lost().map(({ id, name, isAsked }) => ({
    id: `${isAsked ? 'answer' : 'question'} ${id}`,
    icon: <Icon name="question" />,
    name,
    place: isAsked ? 'your answer' : 'not asked yet'
  }))

/** Saves what is typed, and tells what is lost all the same. What runs is asked for after that. */
export const lostOf = async (typed: Typed, running: () => Promise<readonly LostThing[]>): Promise<Lost> => {
  await saveAll(typed)
  return {
    unsaved: unsavedIn(typed),
    running: await running(),
    comments: commentsIn(typed),
    questions: questionsIn(typed)
  }
}
