import type { FC } from 'react'

import { Button, IconButton } from '@components/controls'
import type { FileLinks } from '@components/links'
import { FilePath } from '@features/code'
import type { TourStep } from '@ipc/types/tour-step'
import { StopCode } from './stop-code'
import styles from './stop-pane.module.css'
import { folderOf, type FoundStop, pathOf, type Stop } from './use-stops'

export interface StopPaneProps {
  readonly stop: Stop
  readonly found: FoundStop
  /** Whether the person looks around, away from the step that they are at. */
  readonly isAside: boolean
  readonly at: number
  readonly steps: readonly TourStep[]
  readonly stops: readonly FoundStop[]
  readonly onGo: (step: number) => void
  /** Opens a file in a tab of its own. */
  readonly onOpen?: FileLinks['open']
}

/** The file that a step is about, or one that the person looks at meanwhile. */
export const StopPane: FC<StopPaneProps> = ({ stop, found, isAside, at, steps, stops, onGo, onOpen }) => {
  const now = found.state === 'there' ? found.found?.now : undefined
  return (
    <section aria-label="Code" className={styles.pane}>
      {isAside && (
        <div role="status" className={styles.aside}>
          <span>{`You are looking around. The tour waits at ${at === 0 ? 'the full picture' : `step ${at}`}.`}</span>
          <Button onPress={() => onGo(at)}>{at === 0 ? 'Back to the full picture' : `Back to step ${at}`}</Button>
        </div>
      )}
      <div className={styles.bar}>
        <FilePath codebase={folderOf(stop.file)} path={pathOf(stop.file)} />
        {found.state === 'there' && onOpen && (
          <IconButton icon="open" label="Open the file without the tour" onPress={() => onOpen(stop.file, now)} />
        )}
      </div>
      <StopCode stop={stop} found={found} at={isAside ? undefined : at} steps={steps} stops={stops} onGo={onGo} />
    </section>
  )
}
