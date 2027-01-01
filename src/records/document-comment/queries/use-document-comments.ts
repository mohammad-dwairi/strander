import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { OneDocument } from '@ipc/types/one-document'
import { recentKey } from '@records/saving'

/** What was said about a document, the first comment first. Nothing is read without one. */
export const useDocumentComments = (document?: OneDocument) =>
  useQuery({
    queryKey: [...recentKey(document?.workspaceId ?? ''), 'comments', document?.projectId, document?.id],
    queryFn: document ? () => call('list_document_comments', document) : skipToken
  })
