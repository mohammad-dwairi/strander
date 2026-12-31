import { type FC, use, useEffect } from 'react'

import { LiveContext, noteOfRecord } from '@components/links'
import { type LinkProps, PressedLink } from './pressed-link'

interface RecordLinkProps extends LinkProps {
  readonly href: string
}

/** The words of a link to a record, which open it where the text may do so and the record is there. */
export const RecordLink: FC<RecordLinkProps> = ({ href, words, children }) => {
  const live = use(LiveContext)
  const ask = live?.ask
  useEffect(() => ask?.([href]), [ask, href])
  const name = live?.names.get(href)
  return (
    <PressedLink
      name={name ?? ''}
      note={noteOfRecord(words, name)}
      onOpen={live && name ? () => live.open(href) : undefined}
    >
      {children}
    </PressedLink>
  )
}
