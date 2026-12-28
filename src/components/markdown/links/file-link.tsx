import { type FC, type ReactNode, use, useEffect } from 'react'

import { FileLinksContext, noteOf } from '@components/links'
import styles from '../markdown.module.css'

interface FileLinkProps {
  file: string
  line?: number
  children: ReactNode
}

/** The words of a link to a file of the code, which open it where the text may do so and the file is there. */
export const FileLink: FC<FileLinkProps> = ({ file, line, children }) => {
  const links = use(FileLinksContext)
  const ask = links?.ask
  useEffect(() => ask?.([file]), [ask, file])
  const state = links?.states.get(file)
  const words = typeof children === 'string' ? children : ''
  return (
    <>
      {links && state === 'there' ? (
        <button
          type="button"
          title={`Open ${file}`}
          className={styles.file}
          // Around it can be a block that is there to be written in.
          onMouseDown={(event) => event.stopPropagation()}
          onClick={() => links.open(file, line)}
        >
          {children}
        </button>
      ) : (
        children
      )}
      <span className={styles.address}>{noteOf(file, words, state)}</span>
    </>
  )
}
