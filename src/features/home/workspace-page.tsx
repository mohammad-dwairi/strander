import type { FC } from 'react'

import { Banner } from '@components/controls'
import { errorWords } from '@records/words'
import { Board, useArranged } from './board'
import { Cover } from './cover'
import { Failures } from './failures'
import type { HomeProps } from './home'
import styles from './home.module.css'
import { StartHere } from './start-here'
import { useViews } from './use-views'
import { useWorkspaceViews } from './use-workspace-views'

/** What a workspace is about, how its work goes and what waits there, as the person arranged it. */
export const WorkspacePage: FC<HomeProps> = (props) => {
  const { workspace, now, projects, isArranging, onArrange } = props
  const { views: shared, recent, pulse, pins } = useViews(props)
  const arranged = useArranged(workspace.id, false)
  const views = { ...shared, ...useWorkspaceViews(props, pulse.data) }
  const first = arranged.layout.parts.find(({ id }) => views[id]?.draw)
  // The cable leads into the cards, so it is there only while these come first and stand beside each other.
  const isCabled = !isArranging && first?.id === 'projects' && first.size === 'large'
  return (
    <div className={styles.wide}>
      <Cover workspace={workspace} projects={isCabled && projects ? projects : []} now={now} />
      <div className={`${styles.page} ${styles.below}`}>
        {recent.hasNone && projects?.length === 0 && (
          <StartHere workspace={workspace} onCreateProject={props.onCreateProject} />
        )}
        {pulse.error && <Banner onRetry={() => void pulse.refetch()}>{errorWords(pulse.error)}</Banner>}
        <Failures
          layout={arranged.layout}
          of={[
            { part: 'continue', error: recent.error, retry: recent.retry },
            { part: 'pins', error: pins.error, retry: () => void pins.refetch() }
          ]}
        />
        <Board
          arranged={arranged}
          views={views}
          isArranging={isArranging}
          onArrange={onArrange}
          untitled={isCabled ? 'projects' : undefined}
        />
      </div>
    </div>
  )
}
