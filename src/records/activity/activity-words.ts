import type { Activity } from '@ipc/types/activity'
import type { ActivityOfPlace } from '@ipc/types/activity-of-place'
import type { PinPage } from '@ipc/types/pin-page'
import type { TakenBack } from '@ipc/types/taken-back'
import { andWords } from '@records/words'

/** The parts of a ticket, as its page names them. */
const ticketParts: Readonly<Record<string, string>> = {
  title: 'title',
  description: 'description',
  kind: 'type',
  parentId: 'parent',
  sprintId: 'sprint',
  priority: 'priority',
  labels: 'labels',
  points: 'points',
  due: 'due date'
}

/** The parts of a project, a tracker, a folder, a reminder or a pinned note. A reminder is a text, and has no name. */
const otherParts: Readonly<Record<string, string>> = {
  title: 'name',
  description: 'description',
  colour: 'color',
  text: 'text',
  day: 'day',
  time: 'time'
}

/** The parts of a question. What it asks is its name. */
const questionParts: Readonly<Record<string, string>> = {
  question: 'question',
  context: 'context',
  labels: 'labels',
  answers: 'possible answers',
  waiting: 'tickets that wait for it'
}

const takenBack: Readonly<Record<TakenBack, string>> = {
  project: 'a project',
  folder: 'a folder',
  document: 'a document',
  canvas: 'a canvas',
  page: 'a page',
  tour: 'a tour',
  scratch: 'a scratch',
  reminder: 'a reminder',
  pinnednote: 'a pinned note',
  question: 'a question',
  tracker: 'a tracker',
  sprint: 'a sprint',
  story: 'a story',
  task: 'a task',
  bug: 'a bug',
  epic: 'an epic',
  subtask: 'a subtask',
  criterion: 'a criterion',
  comment: 'a comment',
  reviewcomment: 'a comment of a review'
}

const pageWords: Readonly<Record<PinPage, string>> = {
  home: 'the home page',
  project: 'the project’s home'
}

/** What something was done in is called, for a list of these. */
export const titleOf = (place: ActivityOfPlace, workspaceName = '') =>
  place.in === 'workspace' ? workspaceName : place.title

const idOf = (place: ActivityOfPlace) =>
  place.in === 'workspace' ? undefined : place.in === 'pull-request' ? place.title : place.id

const partWords = (place: ActivityOfPlace, parts: readonly string[]) => {
  if (place.in === 'ticket') {
    const names = parts.flatMap((part) => ticketParts[part] ?? [])
    return names.length > 0 && names.length < 4
      ? `Changed the ${andWords(names)} of ${place.name}`
      : `Changed ${place.name}`
  }
  if (place.in === 'question') {
    return `Changed the ${andWords(parts.flatMap((part) => questionParts[part] ?? []))}`
  }
  if (place.in !== 'item') {
    const names = parts.flatMap((part) =>
      place.in === 'pinnednote' && part === 'title' ? part : (otherParts[part] ?? [])
    )
    if (names.length > 0 && names.join() !== 'name') {
      return `Changed the ${andWords(names)}`
    }
  }
  return parts.length === 1 && parts[0] === 'title' ? 'Renamed it' : 'Changed it'
}

/** What was done, in a few words: "Renamed it" or "Moved PAY-12 to Doing". */
export const didWords = ({ did, place }: Activity) => {
  const name = place.in === 'ticket' ? place.name : place.in === 'pull-request' ? `#${place.number}` : 'it'
  switch (did.do) {
    case 'create':
      return place.in === 'question' ? 'Asked it' : `Created ${name}`
    case 'change':
      return partWords(place, did.parts)
    case 'move-to':
      return `Moved ${name} to ${did.column}`
    case 'reorder':
      return `Moved ${name} in its list`
    case 'suggest-answer':
      return 'Suggested an answer'
    case 'decide':
      return `Decided: “${did.answer}”`
    case 'reopen':
      return 'Reopened it'
    case 'comment':
      return place.in === 'pull-request' ? `Drafted a comment on ${name}` : `Commented on ${name}`
    case 'add-criterion':
      return `Added a criterion to ${name}`
    case 'change-criterion':
      return `${did.isDone ? 'Ticked' : 'Unticked'} “${did.text}”`
    case 'link':
      return `Linked ${name}`
    case 'unlink':
      return `Removed a link of ${name}`
    case 'pin':
      return `Pinned ${name} to ${pageWords[did.page]}`
    case 'unpin':
      return `Unpinned ${name} from ${pageWords[did.page]}`
    case 'change-comment':
      return `Changed a comment on ${name}`
    case 'reword-criterion':
      return `Reworded a criterion of ${name}`
    case 'move-into':
      return did.folder === null ? `Moved ${name} to the top level` : `Moved ${name} into “${did.folder}”`
    case 'sort':
      return 'Sorted by name'
    case 'finish':
      return did.isDone ? 'Marked it as done' : 'Marked it as not done'
    case 'use-sprints':
      return did.isOn ? 'Turned on sprints' : 'Turned off sprints'
    case 'rename-column':
      return `Renamed a column to “${did.name}”`
    case 'create-sprint':
      return `Planned Sprint ${did.sprint}`
    case 'change-sprint':
      return `Changed Sprint ${did.sprint}`
    case 'start-sprint':
      return `Started Sprint ${did.sprint}`
    case 'finish-sprint':
      return `Finished Sprint ${did.sprint}`
    case 'take-back':
      return `Deleted ${takenBack[did.what]} that it had created`
  }
}

/** What goes for good when it is undone, or nothing for what can be done again. */
export const deletedByUndo = ({ did, place }: Activity) => {
  switch (did.do) {
    case 'create':
      return `“${titleOf(place)}”`
    case 'comment':
      return 'this comment'
    case 'add-criterion':
      return 'this criterion'
    case 'create-sprint':
      return `Sprint ${did.sprint}`
    default:
      return undefined
  }
}

/** Whether something can be read before and after it. */
export const hasTexts = ({ did, place }: Activity) =>
  did.do === 'change' &&
  (place.in === 'item' ||
    (place.in === 'ticket' && did.parts.some((part) => part === 'title' || part === 'description')))

/**
 * What the list shows of all that was done: what the person did to one thing in a row is one line, and so is a thing with
 * what an app put into it right after it had created it.
 */
export const shownOf = (all: readonly Activity[]): Activity[] =>
  all.filter((one, at) => {
    const newer = all[at - 1]
    if (one.app === null) {
      return newer?.app !== null || idOf(newer.place) !== idOf(one.place)
    }
    return !isPartOfCreating(all, at)
  })

const isPartOfCreating = (all: readonly Activity[], at: number) => {
  const { app, place, did, undoneBy } = all[at]
  if (undoneBy !== null || !['change', 'add-criterion'].includes(did.do)) {
    return false
  }
  for (const older of all.slice(at + 1)) {
    if (older.app !== app || idOf(older.place) !== idOf(place)) {
      return false
    }
    if (older.did.do === 'create') {
      return older.undoneBy === null
    }
    if (!['change', 'add-criterion'].includes(older.did.do)) {
      return false
    }
  }
  return false
}
