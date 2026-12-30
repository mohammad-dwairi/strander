import type { FC } from 'react'

import { useIsLight } from '@components/appearance'
import { IconButton } from '@components/controls'

interface PageThemeProps {
  /** Whether the page is in the other theme now. */
  readonly isTurned: boolean
  readonly onTurn: () => void
}

/** Shows one page of HTML in the other theme than the app has, and back. */
export const PageTheme: FC<PageThemeProps> = ({ isTurned, onTurn }) => {
  const isPageLight = useIsLight() !== isTurned
  return (
    <IconButton
      icon={isPageLight ? 'moon' : 'sun'}
      label={isPageLight ? 'Show in dark' : 'Show in light'}
      onPress={onTurn}
    />
  )
}
