import type { FC } from 'react'

import { Nothing, OutlineRow } from '@components/nothing'

interface NoCodebaseProps {
  readonly onLink: () => void
}

/** What the panel says while no codebase is linked. */
export const NoCodebase: FC<NoCodebaseProps> = ({ onLink }) => (
  <Nothing
    outline={
      <>
        <OutlineRow width="50%" />
        <OutlineRow isInside width="58%" />
        <OutlineRow isInside width="40%" />
      </>
    }
    title="No code linked"
    action={{ name: 'Link a codebase', onPress: onLink }}
  >
    Link the folder of your code to read and change it beside your documents.
  </Nothing>
)
