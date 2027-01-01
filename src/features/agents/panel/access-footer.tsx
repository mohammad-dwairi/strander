import type { FC } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { Banner, Icon, Toggle } from '@components/controls'
import { useTurnAccess } from '@records/agent'
import { errorWords } from '@records/words'
import styles from './panel.module.css'
import { ProjectAccess } from './project-access'

export interface AccessFooterProps {
  readonly workspaceId: string
  /** The project on screen. */
  readonly projectId?: string
  /** Opens all that the person allowed. */
  readonly onAccess: () => void
}

/** Whether AI can use the project on screen, and whether apps can connect at all. Turning that off ends every connection. */
export const AccessFooter: FC<AccessFooterProps & { readonly isOn: boolean }> = ({
  isOn,
  workspaceId,
  projectId,
  onAccess
}) => {
  const turn = useTurnAccess()
  return (
    <>
      <footer className={styles.footer}>
        {projectId && <ProjectAccess workspaceId={workspaceId} projectId={projectId} />}
        <RowButton className={styles.allowed} onPress={onAccess}>
          <Icon name="gear" />
          All projects…
        </RowButton>
      </footer>
      <footer className={styles.footer}>
        {turn.error && <Banner>{errorWords(turn.error)}</Banner>}
        <Toggle isOn={isOn} isDisabled={turn.isPending} onChange={(isOn) => turn.mutate(isOn)}>
          <span className={styles.can}>AI apps can connect</span>
        </Toggle>
      </footer>
    </>
  )
}
