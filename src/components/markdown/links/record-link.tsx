import { type FC, type ReactNode, use, useEffect } from 'react'

import { LiveContext, noteOfRecord } from '@components/links'
import styles from '../markdown.module.css'

interface RecordLinkProps {
  href: string
  children: ReactNode
}

/** The words of a link to a record, which open it where the text may do so and the record is there. */
export const RecordLink: FC<RecordLinkProps> = ({ href, children }) => {
  const live = use(LiveContext)
  const ask = live?.ask
  useEffect(() => ask?.([href]), [ask, href])
  const state = live?.names.get(href)
  const words = typeof children === 'string' ? children : ''
  return (
    <>
      {live && state ? (
        <button
          type="button"
          title={`Open ${state}`}
          className={styles.file}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={() => live.open(href)}
        >
          {children}
        </button>
      ) : (
        children
      )}
      <span className={styles.address}>{noteOfRecord(words, state)}</span>
    </>
  )
}
