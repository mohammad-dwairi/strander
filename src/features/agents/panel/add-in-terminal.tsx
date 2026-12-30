import { type FC, useState } from 'react'
import { Button as AriaButton } from 'react-aria-components'

import { Button } from '@components/controls'
import { CopyBox } from './copy-box'
import styles from './panel.module.css'
import { Step } from './step'

interface AddInTerminalProps {
  /** The app, as the person knows it. */
  readonly name: string
  /** What runs, for whoever wants to see it before. */
  readonly command: string
  /** Whether AI apps can connect already. */
  readonly isOn: boolean
  /** Whether the app said that it has Strander. */
  readonly isAdded: boolean
  readonly onAdd: () => void
  /** Told when the person takes the command to run it themselves. */
  readonly onTaken: () => void
}

/** The first step for an app that Strander knows. Its press runs the one command there is, which the core holds. */
export const AddInTerminal: FC<AddInTerminalProps> = ({ name, command, isOn, isAdded, onAdd, onTaken }) => {
  const [isShown, setShown] = useState(false)
  if (isAdded) {
    return <Step number={1} isDone title={`Added to ${name}`} />
  }
  return (
    <Step number={1} title={`Add Strander to ${name}`}>
      <div className={styles.add}>
        <Button kind="primary" icon="terminal" onPress={onAdd}>
          Add in terminal
        </Button>
      </div>
      <p className={styles.small}>
        {isOn ? 'Runs one command. ' : 'Runs one command, and lets AI apps on this Mac connect. '}
        <AriaButton aria-expanded={isShown} className={styles.link} onPress={() => setShown(!isShown)}>
          {isShown ? 'Hide command' : 'Show command'}
        </AriaButton>
      </p>
      {isShown && <CopyBox label="Copy command" isCode text={command} onCopied={onTaken} />}
    </Step>
  )
}
