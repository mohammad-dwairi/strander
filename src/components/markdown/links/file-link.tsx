import { type FC, use, useEffect } from 'react'

import { FileLinksContext, type LinesAt, noteOf } from '@components/links'
import { LeadingLink } from './leading-link'
import { type LinkProps, PressedLink } from './pressed-link'

interface FileLinkProps extends LinkProps {
  readonly file: string
  readonly lines?: LinesAt
}

/** The words of a link to a file of the code, which open it where the text may do so and the file is there. */
export const FileLink: FC<FileLinkProps> = ({ file, lines, words, children }) => {
  const links = use(FileLinksContext)
  const ask = links?.ask
  useEffect(() => ask?.([file]), [ask, file])
  const state = links?.states.get(file)
  if (links?.lead && state === 'there') {
    return (
      <LeadingLink file={file} lines={lines} lead={links.lead}>
        {children}
      </LeadingLink>
    )
  }
  return (
    <PressedLink
      name={file}
      note={noteOf(file, words, state)}
      onOpen={links && state === 'there' ? () => links.open(file, lines) : undefined}
    >
      {children}
    </PressedLink>
  )
}
