import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import type { PageLayout, PartId } from '@records/workspace'

interface FailuresProps {
  readonly layout: PageLayout
  /** What each part is read from. */
  readonly of: readonly {
    readonly part: PartId
    readonly error: CommandError | null
    readonly retry: () => void
  }[]
}

const names: Readonly<Partial<Record<PartId, string>>> = {
  reminders: 'The reminders',
  continue: 'What was changed last',
  pins: 'What is pinned'
}

/** Why parts of the page cannot be read. Of one that is off the page nobody asked. */
export const Failures: FC<FailuresProps> = ({ layout, of }) =>
  of.map(
    ({ part, error, retry }) =>
      error &&
      !layout.off.includes(part) && (
        <Banner key={part} title={`${names[part]} could not be read`} onRetry={retry}>
          {errorWords(error)}
        </Banner>
      )
  )
