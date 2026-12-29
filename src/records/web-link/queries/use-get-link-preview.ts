import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { WebLinkOfItem } from '@ipc/types/web-link-of-item'
import { previewKey } from './cache'

/** Asks the site of a link what its page shows. Only a press of the person may start it. */
export const useGetLinkPreview = (link: WebLinkOfItem) => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: () => call('get_link_preview', link),
    onSuccess: (preview) => cache.setQueryData(previewKey(link), preview)
  })
}
