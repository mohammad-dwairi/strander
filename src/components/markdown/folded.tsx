import { type FC, use } from 'react'

import type { Props } from './elements'
import { Unfolded } from './unfolded'

/** A note that opens and closes. */
export const Folded: FC<Props<'details'>> = ({ node, children }) => {
  const isUnfolded = use(Unfolded)
  const { dataNote, dataFold } = node?.properties ?? {}
  return (
    <details
      // What the person opened or closed since is theirs, until another way to draw it is asked for.
      key={String(isUnfolded)}
      open={isUnfolded || dataFold === '+'}
      data-note={dataNote as string}
      data-fold={dataFold as string}
    >
      {children}
    </details>
  )
}
