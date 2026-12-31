import { Icon } from '@components/controls'
import { fileOf, type Told } from '@components/links'
import type { FoundRecord } from '@ipc/types/found-record'
import type { ItemKind } from '@ipc/types/item-kind'
import { FileIcon, nameOf } from '@records/codebase'
import { KindIcon } from '@records/item'
import { isImage } from '@records/linked-folder'
import { KindMark, TrackerIcon } from '@records/tracker'
import { AboutTracker } from './about-tracker'

const ofItem: Record<ItemKind, string> = {
  document: 'All of its text',
  scratch: 'All of its text',
  canvas: 'All that is on it',
  page: 'Its still picture, without its code',
  tour: 'What it is about, without its steps'
}

const ofRecord = (workspaceId: string, href: string, { what, projectId, id }: FoundRecord): Told => {
  switch (what.type) {
    case 'project':
      return { icon: <Icon name="project" />, about: 'Its name and what it is for' }
    case 'tracker':
      return {
        icon: <TrackerIcon />,
        about: <AboutTracker tracker={{ workspaceId, projectId: projectId!, id }} href={href} />
      }
    case 'ticket':
      return { icon: <KindMark kind={what.kind} />, about: 'Its title and how far it is' }
    case 'item':
      return { icon: <KindIcon kind={what.kind} />, about: ofItem[what.kind] }
  }
}

/** What a live part is and how much of it is shown, for somebody who decides whether others get it. */
export const toldOf = (workspaceId: string, href: string, record?: FoundRecord | null): Told | undefined => {
  const file = fileOf(href)
  if (file !== undefined) {
    const name = nameOf(file)
    return {
      icon: <FileIcon name={name} />,
      about: isImage(name)
        ? 'Its name, and the image in a PDF'
        : href.includes('#L')
          ? 'The lines that are shown'
          : 'What is shown of it'
    }
  }
  return record ? ofRecord(workspaceId, href, record) : undefined
}
