import type { FC, ReactNode } from 'react'

import { Banner } from '@components/controls'
import { useTurnAccess } from '@records/agent'
import { errorWords } from '@records/words'
import { AccessSwitch } from '../access'
import styles from './panel.module.css'

interface AccessFooterProps {
  readonly isOn: boolean
  readonly children: ReactNode
}

/** Whether apps can connect at all. Turning it off ends every connection. */
export const AccessFooter: FC<AccessFooterProps> = ({ isOn, children }) => {
  const turn = useTurnAccess()
  return (
    <footer className={styles.footer}>
      {turn.error && <Banner>{errorWords(turn.error)}</Banner>}
      <AccessSwitch isOn={isOn} isDisabled={turn.isPending} onChange={(isOn) => turn.mutate(isOn)}>
        <span className={styles.can}>AI apps can connect</span>
      </AccessSwitch>
      {children}
    </footer>
  )
}
