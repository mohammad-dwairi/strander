import type { FC } from 'react'

import { StripeSwitch } from '@app/shell'
import { useRunning } from '@records/terminal'
import { useFrameModel } from '../model'
import styles from './stripe.module.css'

/** The strip at the left, whose icons change the panel beside them and the one at the bottom, and nothing else. */
export const LeftStripe: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { left, switchLeft, switchTerminal, switchGit, isTerminalShown, isGitShown } = state.panels
  const { project } = state.records
  const isRunning = useRunning().data?.some(({ window }) => window === null)
  const hasGit = project && state.code.git.data
  return (
    <div className={styles.stripe}>
      <StripeSwitch name="Contents" icon="folder" isOn={left === 'contents'} onPress={() => switchLeft('contents')} />
      {onScreen.folders.button(left === 'linked folders', () => switchLeft('linked folders'))}
      {project && (
        <StripeSwitch
          name="Trackers"
          icon="tracker"
          isOn={left === 'trackers'}
          onPress={() => switchLeft('trackers')}
        />
      )}
      {project && <StripeSwitch name="Code" icon="code" isOn={left === 'code'} onPress={() => switchLeft('code')} />}
      {hasGit && (
        <StripeSwitch name="Commit" icon="commit" isOn={left === 'commit'} onPress={() => switchLeft('commit')} />
      )}
      {onScreen.pulls.button(left === 'pull requests', () => switchLeft('pull requests'))}
      <StripeSwitch
        name="Terminal"
        icon="terminal"
        isOn={isTerminalShown}
        onPress={switchTerminal}
        news={isRunning ? 'a program runs' : undefined}
        isAtEnd
      />
      {hasGit && <StripeSwitch name="Git" icon="branch" isOn={isGitShown} onPress={switchGit} />}
    </div>
  )
}
