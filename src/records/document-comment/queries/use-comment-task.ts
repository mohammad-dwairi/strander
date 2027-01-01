import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { OneDocument } from '@ipc/types/one-document'
import type { Words } from '@ipc/types/words'
import { readItemsAgain } from '@records/item'
import { noteSaved } from '@records/saving'

/** Something that the person does with the comments of a document. */
export type CommentTask =
  /** `words` are what it is about, or nothing for the whole document. */
  | { readonly do: 'add'; readonly id: string; readonly words: Words | null; readonly text: string }
  | { readonly do: 'answer'; readonly id: string; readonly text: string }
  | { readonly do: 'close' | 'open again' | 'delete'; readonly id: string }
  /** They looked at what was answered. */
  | { readonly do: 'see' }

const send = (document: OneDocument, task: CommentTask) => {
  switch (task.do) {
    case 'add':
      return call('comment_on_document', { document, id: task.id, words: task.words, text: task.text })
    case 'answer':
      return call('answer_document_comment', { comment: { document, id: task.id }, text: task.text })
    case 'close':
    case 'open again':
      return call('close_document_comment', { comment: { document, id: task.id }, isClosed: task.do === 'close' })
    case 'delete':
      return call('delete_document_comment', { document, id: task.id })
    case 'see':
      return call('note_answers_seen', document)
  }
}

/** Does something with the comments of a document. */
export const useCommentTask = (document: OneDocument) => {
  const cache = useQueryClient()
  return useMutation<null, CommandError, CommentTask>({
    mutationFn: (task) => send(document, task),
    onSettled: () => {
      noteSaved(cache, document.workspaceId)
      return readItemsAgain(cache, document)
    }
  })
}
