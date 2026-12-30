import type { FC } from 'react'

import { CopyBox } from './copy-box'
import styles from './panel.module.css'
import { Step } from './step'

interface AddByHandProps {
  readonly command: string
  /** Whether AI apps can connect already. */
  readonly isOn: boolean
  readonly onTaken: () => void
}

/** The first step for an app that Strander does not know, which gets the command from the person. */
export const AddByHand: FC<AddByHandProps> = ({ command, isOn, onTaken }) => (
  <Step number={1} title="Add Strander to the app">
    <CopyBox label="Copy command" isCode text={command} onCopied={onTaken} />
    <p className={styles.small}>
      Give the app this command as a local MCP server.
      {!isOn && ' Copying it also lets AI apps on this Mac connect.'}
    </p>
  </Step>
)
