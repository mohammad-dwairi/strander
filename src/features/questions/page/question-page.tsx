import { type FC, useState, useSyncExternalStore } from 'react'

import { Banner, Button, Icon, Menu, MenuItem, MenuLine, MoreMenu } from '@components/controls'
import { LabelPicker, LabelPills } from '@components/labels'
import type { ProjectQuestion } from '@ipc/types/project-question'
import type { QuestionsOfProject } from '@ipc/types/questions-of-project'
import { type QuestionDrafts, useQuestionTask } from '@records/question'
import { errorWords } from '@records/words'
import { DeleteQuestion, EditQuestion } from '../dialogs'
import { askedSentence } from '../question-words'
import type { TicketOfQuestion } from '../ticket-of-question'
import { AboutQuestion } from './about-question'
import { AnswerForm } from './answer-form'
import { DecidedBefore } from './decided-before'
import { Decision } from './decision'
import { OtherAnswers } from './other-answers'
import styles from './question-page.module.css'

export interface QuestionPageProps extends QuestionsOfProject {
  readonly question: ProjectQuestion
  /** The labels that the questions of the project have. */
  readonly known: readonly string[]
  /** The items of the project's trackers, by their ids. */
  readonly tickets: ReadonlyMap<string, TicketOfQuestion>
  readonly trackers: readonly { readonly id: string; readonly name: string }[]
  readonly now: Date
  readonly drafts: QuestionDrafts
  readonly onOpenTicket: (ticket: TicketOfQuestion) => void
  /** Asks for a new item of a tracker, which says what was decided. */
  readonly onNewTicket: (trackerId: string, description: string) => void
  readonly onOpenWindow: () => void
  readonly onDeleted: () => void
}

/** What a new item says of the decision that it comes from, as Markdown. */
const decisionText = ({ details, decision }: ProjectQuestion) =>
  [`**${details.question}**`, decision?.says.answer, decision?.says.why].filter(Boolean).join('\n\n')

/** A question as a page: what is to be decided, or what was. */
export const QuestionPage: FC<QuestionPageProps> = ({
  workspaceId,
  projectId,
  question,
  known,
  tickets,
  trackers,
  now,
  drafts,
  onOpenTicket,
  onNewTicket,
  onOpenWindow,
  onDeleted
}) => {
  const { id, revision, details, suggestion, decision, earlier } = question
  const at = { workspaceId, projectId }
  const task = useQuestionTask(at)
  const draft = useSyncExternalStore(drafts.subscribe, () => drafts.answers().get(id)?.draft)
  const [dialog, setDialog] = useState<'edit' | 'delete'>()
  const change = (part: Partial<typeof details>) =>
    task.mutate({ do: 'change', id, revision, details: { ...details, ...part } })
  const createTicket = (trackerId: string) => onNewTicket(trackerId, decisionText(question))
  const about = (
    <AboutQuestion
      details={details}
      tickets={tickets}
      isDecided={decision !== null}
      onOpenTicket={onOpenTicket}
      onWaiting={decision ? undefined : (waiting) => change({ waiting: [...waiting] })}
    />
  )
  return (
    <article className={styles.page}>
      <div className={styles.top}>
        {details.labels.length > 0 && <LabelPills labels={details.labels} />}
        <LabelPicker
          trigger={
            <Button kind="quiet" icon="plus">
              Label
            </Button>
          }
          labels={details.labels}
          known={known}
          onChange={(labels) => change({ labels: [...labels] })}
        />
        <span className={styles.when} data-decided={decision ? true : undefined}>
          {decision && <Icon name="done" />}
          {decision ? 'Decided' : askedSentence(question, now)}
        </span>
        <MoreMenu>
          {!decision && <MenuItem icon={<Icon name="pencil" />} name="Edit…" onAction={() => setDialog('edit')} />}
          <MenuItem icon={<Icon name="open" />} name="Open in new window" onAction={onOpenWindow} />
          <MenuLine />
          <MenuItem isDanger icon={<Icon name="trash" />} name="Delete…" onAction={() => setDialog('delete')} />
        </MoreMenu>
      </div>
      <h1 className={`selectable ${styles.question}`}>{details.question}</h1>
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
      {decision ? (
        <>
          <Decision decision={decision} now={now} />
          <div className={styles.foot}>
            <p className={styles.note}>AI apps go by this from now on.</p>
            <Button
              icon="rollback"
              isPending={task.isPending}
              onPress={() => task.mutate({ do: 'reopen', id, revision })}
            >
              Reopen
            </Button>
            {trackers.length === 1 && (
              <Button icon="plus" onPress={() => createTicket(trackers[0].id)}>
                Create ticket
              </Button>
            )}
            {trackers.length > 1 && (
              <Menu label="Trackers" trigger={<Button icon="plus">Create ticket</Button>}>
                {trackers.map(({ id, name }) => (
                  <MenuItem key={id} icon={<Icon name="tracker" />} name={name} onAction={() => createTicket(id)} />
                ))}
              </Menu>
            )}
          </div>
          {(details.context || details.waiting.some((id) => tickets.has(id))) && (
            <section>
              <h2 className={styles.heading}>What it was about</h2>
              {about}
            </section>
          )}
          <OtherAnswers answers={details.answers.filter(({ answer }) => answer !== decision.says.answer)} />
        </>
      ) : (
        <>
          {about}
          <AnswerForm
            details={details}
            suggestion={suggestion}
            draft={draft}
            isPending={task.isPending}
            onDraft={(draft) => drafts.answer(projectId, id, { ...draft, question: details.question })}
            onDecide={(answer) =>
              task.mutate({ do: 'decide', id, revision, answer }, { onSuccess: () => drafts.answer(projectId, id) })
            }
          />
        </>
      )}
      <DecidedBefore earlier={earlier} now={now} />
      {dialog === 'edit' && <EditQuestion {...at} question={question} onClose={() => setDialog(undefined)} />}
      {dialog === 'delete' && (
        <DeleteQuestion
          {...at}
          question={question}
          onDeleted={() => {
            drafts.answer(projectId, id)
            onDeleted()
          }}
          onClose={() => setDialog(undefined)}
        />
      )}
    </article>
  )
}
