import { useSyncExternalStore } from 'react'

import { Failure, StripeSwitch } from '@app/shell'
import type { Tab } from '@app/tabs'
import { Icon } from '@components/controls'
import {
  AllQuestions,
  AskQuestion,
  OpenQuestions,
  QuestionPage,
  QuestionsOfTicket,
  QuestionsPanel
} from '@features/questions'
import {
  ALL_QUESTIONS,
  labelsOf,
  type QuestionDrafts,
  questionTabAt,
  questionTabId,
  useQuestions
} from '@records/question'
import { trackerTabId, useTrackers } from '@records/tracker'
import { useTicketsOfQuestions } from './use-tickets-of-questions'

export interface QuestionSpaceOptions {
  readonly workspaceId: string
  /** The project on screen. Only a project has questions. */
  readonly projectId?: string
  /** The tabs on screen, one of each side of the page, and the one of them that is in use. */
  readonly shownIds: readonly string[]
  readonly openId?: string
  readonly now: Date
  readonly drafts: QuestionDrafts
  readonly isShown: boolean
  readonly onShow: (isShown: boolean) => void
  /** Goes to a tab, of a question, of all of them or of an item of a tracker. */
  readonly onOpen: (id: string) => void
  /** Opens a tab in another window too. */
  readonly onOpenWindow: (id: string) => void
  readonly onClose: (ids: readonly string[]) => void
  readonly onNewTicket: (trackerId: string, description: string) => void
}

const nothingTyped = { question: '', context: '', labels: [] }

/** The questions of the open project: what each part of the window shows of them. */
export const useQuestionSpace = ({
  workspaceId,
  projectId,
  shownIds,
  openId,
  now,
  drafts,
  isShown,
  onShow,
  onOpen,
  onOpenWindow,
  onClose,
  onNewTicket
}: QuestionSpaceOptions) => {
  const { data: questions, error, refetch } = useQuestions(workspaceId, projectId)
  const { data: trackers } = useTrackers(workspaceId, projectId)
  const start = useSyncExternalStore(drafts.subscribe, () => drafts.starts().get(projectId ?? ''))
  const tickets = useTicketsOfQuestions({
    ...{ workspaceId, projectId, trackers, questions },
    isQuestionShown: shownIds.some((id) => questionTabAt(id) !== undefined)
  })
  const known = labelsOf(questions ?? [])
  const find = (id?: string) => questions?.find((question) => question.id === questionTabAt(id))
  const open = (id: string) => onOpen(questionTabId(id))
  const ask = () => {
    if (projectId) {
      drafts.start(projectId, start ?? nothingTyped)
      onShow(true)
    }
  }
  const list = { questions, tickets, now, onOpen: open }
  const read = { error, onRetry: () => void refetch() }

  return {
    all: questions,

    /** Whether the tab with that id is of a question that is gone, as far as they were read. */
    isGone: (id: string) => questionTabAt(id) !== undefined && questions !== undefined && find(id) === undefined,

    /** The tab with that id, or nothing for a tab of anything else, or of what is gone. */
    tab: (id: string): Tab | undefined => {
      const title = id === ALL_QUESTIONS ? 'Questions' : find(id)?.details.question
      return title === undefined ? undefined : { id, icon: <Icon name="question" />, title }
    },

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf: (id?: string) => {
      const question = find(id)
      const isAll = id === ALL_QUESTIONS
      // Until they are read, nothing is known of one that has a tab.
      const isOpen = projectId !== undefined && (isAll || (questionTabAt(id) !== undefined && (question || !questions)))
      return {
        /** Whether a question or all of them have the page. */
        isOpen: Boolean(isOpen),
        way: isOpen ? ['Questions', ...(question ? [question.details.question] : [])] : undefined,
        page: isOpen && (
          <>
            {isAll && <AllQuestions key={projectId} {...list} {...read} onAsk={ask} />}
            {!isAll && !question && <Failure error={error ?? undefined} onRetry={read.onRetry} />}
            {question && (
              <QuestionPage
                key={question.id}
                {...{ workspaceId, projectId, question, known, tickets, now, drafts }}
                trackers={(trackers ?? []).map(({ tracker }) => ({ id: tracker.id, name: tracker.details.name }))}
                onOpenTicket={({ id, trackerId }) => onOpen(trackerTabId({ trackerId, ticketId: id }))}
                onNewTicket={onNewTicket}
                onOpenWindow={() => onOpenWindow(questionTabId(question.id))}
                onDeleted={() => onClose([questionTabId(question.id)])}
              />
            )}
          </>
        )
      }
    },

    /** The switch of the panel, for the strip at the right. */
    button: projectId && (
      <StripeSwitch name="Questions" icon="question" isOn={isShown} onPress={() => onShow(!isShown)} />
    ),

    panel: isShown && projectId && (
      <QuestionsPanel
        // What is pressed in it is of one project.
        key={`questions ${projectId}`}
        {...list}
        {...read}
        openId={questionTabAt(openId)}
        ask={
          start && (
            <AskQuestion
              {...{ workspaceId, projectId, known }}
              draft={start}
              onDraft={(draft) => drafts.start(projectId, draft)}
            />
          )
        }
        onAsk={ask}
        onShowAll={() => onOpen(ALL_QUESTIONS)}
        onHide={() => onShow(false)}
      />
    ),

    /** The ones that wait for the person most, for the home page of the project. */
    list: <OpenQuestions {...list} onShowAll={() => onOpen(ALL_QUESTIONS)} />,

    /** The ones that an item of a tracker waits for. */
    ofTicket: (ticketId: string) => <QuestionsOfTicket ticketId={ticketId} questions={questions} onOpen={open} />
  }
}

export type QuestionSpace = ReturnType<typeof useQuestionSpace>
