import { useState } from 'react'

import type { NewCommentDraft } from '@features/versions'

/** What the person does with comments and did not send: it is there again when they come back to a document. */
export const useCommentState = () => {
  const [drafts, setDrafts] = useState<ReadonlyMap<string, NewCommentDraft>>(new Map())
  const [typed, setTyped] = useState<ReadonlyMap<string, string>>(new Map())
  const [chosen, setChosen] = useState<string>()
  return {
    /** The comment that is being written, by the id of its document. */
    drafts,
    draft: (documentId: string, draft?: NewCommentDraft) =>
      setDrafts((before) => {
        const next = new Map(before)
        if (draft) {
          next.set(documentId, draft)
        } else {
          next.delete(documentId)
        }
        return next
      }),
    /** What is typed as an answer, by the id of the comment. */
    typed,
    type: (id: string, text: string) => setTyped((before) => new Map(before).set(id, text)),
    /** The comment that the person looks at. */
    chosen,
    choose: setChosen
  }
}

export type CommentState = ReturnType<typeof useCommentState>
