import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { ProjectQuestion } from '@ipc/types/project-question'
import type { QuestionsOfProject } from '@ipc/types/questions-of-project'
import { useQuestionTask } from '@records/question'
import { errorWords } from '@records/words'

export interface DeleteQuestionProps extends QuestionsOfProject {
  readonly question: ProjectQuestion
  readonly onDeleted: () => void
  readonly onClose: () => void
}

/** Asks before a question goes for good. */
export const DeleteQuestion: FC<DeleteQuestionProps> = ({ question, onDeleted, onClose, ...at }) => {
  const { id, revision, details, decision, earlier } = question
  const task = useQuestionTask(at)
  const isDecidedOnce = decision !== null || earlier.length > 0
  return (
    <Dialog
      title="Delete this question?"
      action="Delete question"
      kind="danger"
      isPending={task.isPending}
      problem={errorWords(task.error)}
      onSubmit={() => task.mutate({ do: 'delete', id, revision }, { onSuccess: onDeleted })}
      onClose={onClose}
    >
      <p>
        “{details.question}” is deleted{isDecidedOnce && ', with what you decided'}. This can’t be undone.
      </p>
    </Dialog>
  )
}
