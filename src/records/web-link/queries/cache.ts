import type { WebLinkOfItem } from '@ipc/types/web-link-of-item'

export const previewKey = ({ workspaceId, id, address }: WebLinkOfItem) => ['link-preview', workspaceId, id, address]
