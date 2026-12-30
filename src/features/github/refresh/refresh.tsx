import { type FC, useState } from 'react'

import { IconButton } from '@components/controls'

interface RefreshProps {
  readonly isFetching: boolean
  readonly onAgain: () => Promise<unknown>
}

/** Asks GitHub again. It shows that this goes on when the person asked, and not when Strander does so by itself. */
export const Refresh: FC<RefreshProps> = ({ isFetching, onAgain }) => {
  const [isAsked, setAsked] = useState(false)
  const again = async () => {
    setAsked(true)
    await onAgain()
    setAsked(false)
  }
  return (
    <IconButton
      icon="fetch"
      label="Refresh"
      isPending={isAsked}
      isDisabled={isFetching && !isAsked}
      onPress={() => void again()}
    />
  )
}
