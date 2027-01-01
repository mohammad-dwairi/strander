import type { FC } from 'react'

import { Dialog, Toggle } from '@components/controls'
import { useAgents, useTurnAccess } from '@records/agent'
import { errorWords } from '@records/words'
import styles from './access.module.css'
import { AllowedApps } from './allowed-apps'
import { Places, type PlacesProps } from './places'

export interface AccessDialogProps extends PlacesProps {
  readonly now: Date
  readonly onClose: () => void
}

/** Whether apps on this Mac can use Strander, which projects are open to them, and which apps the person allowed. */
export const AccessDialog: FC<AccessDialogProps> = ({ now, onClose, ...places }) => {
  const state = useAgents()
  const turn = useTurnAccess()
  return (
    <Dialog title="AI access" leave="Done" problem={errorWords(turn.error)} onClose={onClose}>
      <Toggle isOn={state?.isOn ?? false} isDisabled={!state || turn.isPending} onChange={(isOn) => turn.mutate(isOn)}>
        <span className={styles.about}>
          <span className={styles.strong}>Let AI apps on this Mac connect</span>
          <span className={styles.muted}>
            Each new app asks you once. They can connect only while Strander is open.
          </span>
        </span>
      </Toggle>
      <Places {...places} />
      {state && state.allowed.length > 0 && <AllowedApps allowed={state.allowed} now={now} />}
    </Dialog>
  )
}
