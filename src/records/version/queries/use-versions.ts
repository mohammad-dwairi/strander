import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { OneDocument } from '@ipc/types/one-document'
import { recentKey } from '@records/saving'

/** Every version of a document without its text, the last one first. Nothing is read without one. */
export const useVersions = (document?: OneDocument) =>
  useQuery({
    // Read again whenever something is saved: the document can say something else than its last version then.
    queryKey: [...recentKey(document?.workspaceId ?? ''), 'versions', document?.projectId, document?.id],
    queryFn: document ? () => call('list_versions', document) : skipToken
  })
