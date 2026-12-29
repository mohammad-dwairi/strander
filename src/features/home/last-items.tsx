import type { FC } from 'react'

import { Banner } from '@components/controls'
import { errorWords } from '@records/words'
import { Continue, type ContinueProps } from './continue'
import type { useLastItems } from './use-last-items'

interface LastItemsProps extends Omit<ContinueProps, 'items'> {
  readonly recent: ReturnType<typeof useLastItems>
  /** Whether the person hid them. */
  readonly isHidden: boolean
}

/** The items that were worked on last, or why they cannot be read. */
export const LastItems: FC<LastItemsProps> = ({ recent: { last, error, retry }, isHidden, ...props }) => {
  if (isHidden) {
    return null
  }
  return (
    <>
      {error && <Banner onRetry={retry}>{errorWords(error)}</Banner>}
      {last.length > 0 && <Continue {...props} items={last} />}
    </>
  )
}
