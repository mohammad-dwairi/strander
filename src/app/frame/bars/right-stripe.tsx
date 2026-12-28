import type { FC } from 'react'

import { StripeSwitch } from '@app/shell'
import { WorkspaceMenu } from '@app/title-bar'
import { useFrameModel } from '../model/frame-model'
import styles from './stripe.module.css'

/** The strip at the right: the details and Activity, which take turns, and the workspace. */
export const RightStripe: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, workspaces, onWorkspace, panels, asks } = state
  const { sides, areDetailsShown, agents } = onScreen
  const openWorkspace = (id: string) => {
    if (id === workspace.id) {
      return
    }
    ways.leave()
    onWorkspace(id)
  }
  return (
    <div className={styles.stripe} data-side="right">
      {sides.detailed && (
        <StripeSwitch
          name="Details"
          icon="link"
          isOn={areDetailsShown}
          onPress={() => panels.showDetails(!areDetailsShown)}
        />
      )}
      {agents.button}
      <WorkspaceMenu
        workspace={workspace}
        workspaces={workspaces}
        onOpen={openWorkspace}
        onRename={() => asks.setDialog('rename-workspace')}
        onCreate={() => asks.setDialog('new-workspace')}
      />
    </div>
  )
}
