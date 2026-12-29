import { type FC, use } from 'react'

import { Icon, MenuItem, MenuLine } from '@components/controls'
import { LiveContext, ownWords, siteOf } from '@components/links'
import type { LinkPreview } from '@ipc/types/link-preview'
import type { WebLinkOfItem } from '@ipc/types/web-link-of-item'
import { useGetLinkPreview, useLinkPreview } from '@records/web-link'
import styles from '../live.module.css'
import { Controls, Part } from '../part'
import { Ask } from './ask'
import { Shown } from './shown'

export interface LiveWebProps {
  readonly link: WebLinkOfItem
}

/** The words of the link, or what the page is called when they are only its address. */
const titleOf = (words: string, address: string, preview?: LinkPreview | null) =>
  ownWords(words, address) ?? preview?.title ?? address.replace(/^https?:\/\//, '')

/**
 * A page of the web in a document: its title in a card, and in a preview what it showed when the person asked its site for that. To
 * open the document asks no site.
 */
export const LiveWeb: FC<LiveWebProps> = ({ link }) => {
  const { address } = link
  const { words, as, onChange } = use(Controls)
  const openWeb = use(LiveContext)?.openWeb
  const { data: preview, isPending, error } = useLinkPreview(link)
  const site = useGetLinkPreview(link)
  const isWhole = as === 'whole'
  const title = titleOf(words, address, preview)
  const onOpen = openWeb && (() => openWeb(address))

  if (isWhole && isPending) {
    return <div aria-busy className={styles.waiting} />
  }
  if (isWhole && !preview && onChange) {
    return (
      <Ask
        address={address}
        title={title}
        onOpen={onOpen}
        onChange={onChange}
        onGet={site.mutate}
        isPending={site.isPending}
        error={site.error ?? error}
      />
    )
  }
  return (
    <Part
      icon={<Icon name="link" />}
      title={title}
      // Nobody can follow a link in a copy, so it says all of the address there.
      fact={<span className={styles.address}>{openWeb ? siteOf(address) : address}</span>}
      isCompact={!isWhole || !preview}
      choices={
        isWhole && (
          <>
            <MenuLine />
            <MenuItem icon={<Icon name="fetch" />} name="Get the preview again" onAction={site.mutate} />
          </>
        )
      }
      onOpen={onOpen}
    >
      {preview && <Shown preview={preview} title={title} isPending={site.isPending} error={site.error} />}
    </Part>
  )
}
