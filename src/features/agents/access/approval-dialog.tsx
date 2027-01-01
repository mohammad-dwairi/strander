import type { FC } from 'react'

import { useAgents } from '@records/agent'
import { Approval } from './approval'

export interface ApprovalDialogProps {
  readonly now: Date
}

/**
 * Asks the person about each app that wants to use Strander for the first time, one after another, and about one that they
 * allowed when it can do more since.
 */
export const ApprovalDialog: FC<ApprovalDialogProps> = ({ now }) => {
  const app = useAgents()?.waiting[0]
  return app === undefined ? null : <Approval key={app.name} {...app} now={now} />
}
