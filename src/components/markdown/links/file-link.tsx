import { type FC, use, useEffect } from 'react'

import { FileLinksContext, noteOf } from '@components/links'
import { type LinkProps, PressedLink } from './pressed-link'

interface FileLinkProps extends LinkProps {
  readonly file: string
  readonly line?: number
}

/** The words of a link to a file of the code, which open it where the text may do so and the file is there. */
export const FileLink: FC<FileLinkProps> = ({ file, line, words, children }) => {
  const links = use(FileLinksContext)
  const ask = links?.ask
  useEffect(() => ask?.([file]), [ask, file])
  const state = links?.states.get(file)
  return (
    <PressedLink
      name={file}
      note={noteOf(file, words, state)}
      onOpen={links && state === 'there' ? () => links.open(file, line) : undefined}
    >
      {children}
    </PressedLink>
  )
}
