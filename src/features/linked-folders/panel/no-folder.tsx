import type { FC } from 'react'

import { Nothing, OutlineRow } from '@components/nothing'

interface NoFolderProps {
  readonly onLink: () => void
}

/** What the panel says while no folder is linked. */
export const NoFolder: FC<NoFolderProps> = ({ onLink }) => (
  <Nothing
    outline={
      <>
        <OutlineRow width="50%" />
        <OutlineRow isInside width="58%" />
        <OutlineRow isInside width="40%" />
      </>
    }
    title="No folder linked"
    action={{ name: 'Link a folder', onPress: onLink }}
  >
    Link a normal folder of your Mac to have its files here beside your work.
  </Nothing>
)
