import type { FC } from 'react'

import { Banner } from '@components/controls'
import { errorWords } from '@records/words'
import { partsOf } from '@records/workspace'
import { Board, useArranged } from './board'
import { Cover } from './cover'
import { Failures } from './failures'
import type { HomeProps } from './home'
import styles from './home.module.css'
import { NewWorkspacePage } from './new-workspace-page'
import { useViews } from './use-views'
import { useWorkspaceViews } from './use-workspace-views'

/** What a workspace is about, how its work goes and what waits there, as the person arranged it. */
export const WorkspacePage: FC<HomeProps> = (props) => {
  const { workspace, now, projects, isArranging, onArrange } = props
  const { views: shared, recent, pulse, pins } = useViews(props)
  const arranged = useArranged(workspace.id, false)
  const views = { ...shared, ...useWorkspaceViews(props, pulse.data) }
  const [first] = partsOf(arranged.layout, (id) => views[id]?.draw !== undefined)
  // The cable leads into the cards, so it is there only while these come first and stand beside each other.
  const isCabled = !isArranging && first?.id === 'projects' && first.size === 'large'
  const isNew = !isArranging && recent.hasNone && projects?.length === 0
  return (
    <div className={styles.wide}>
      <Cover workspace={workspace} projects={isCabled && projects ? projects : []} isNew={isNew} now={now} />
      <div className={`${styles.page} ${styles.below}`}>
        {pulse.error && <Banner onRetry={() => void pulse.refetch()}>{errorWords(pulse.error)}</Banner>}
        <Failures
          layout={arranged.layout}
          of={[
            { part: 'continue', error: recent.error, retry: recent.retry },
            { part: 'pins', error: pins.error, retry: () => void pins.refetch() }
          ]}
        />
        {isNew ? (
          <NewWorkspacePage {...props} />
        ) : (
          <Board
            arranged={arranged}
            views={views}
            isArranging={isArranging}
            onArrange={onArrange}
            untitled={isCabled ? 'projects' : undefined}
          />
        )}
      </div>
    </div>
  )
}
