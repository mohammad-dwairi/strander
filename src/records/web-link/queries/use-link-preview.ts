import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { WebLinkOfItem } from '@ipc/types/web-link-of-item'
import { previewKey } from './cache'

/** What the page of a link showed when the person last asked for that, or null. No site is asked for it. */
export const useLinkPreview = (link: WebLinkOfItem) =>
  useQuery({ queryKey: previewKey(link), queryFn: () => call('read_link_preview', link) })
