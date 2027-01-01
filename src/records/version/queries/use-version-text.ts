import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { OneDocument } from '@ipc/types/one-document'
import type { Version } from '@ipc/types/version'

/** What a document said at a version. That of an app grows while the app goes on, and says another moment then. */
export const useVersionText = (document: OneDocument, version?: Version) =>
  useQuery({
    queryKey: ['version', document.workspaceId, document.projectId, document.id, version?.number, version?.at],
    queryFn: version ? async () => (await call('read_version', { document, number: version.number })).text : skipToken,
    staleTime: Infinity
  })
