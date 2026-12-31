import { type FC, useState } from 'react'

import { Button } from '@components/controls'
import { resetAll } from '@components/keymap'
import { count } from '@records/words'

export interface ResetAllProps {
  /** How many actions have other keys than from the start. */
  readonly changed: number
  /** Called with each press, which ends what was asked before. */
  readonly onReset: () => void
}

/** Gives every action its first keys back, once the person said so twice. */
export const ResetAll: FC<ResetAllProps> = ({ changed, onReset }) => {
  const [isResetting, setResetting] = useState(false)
  return (
    <Button
      kind={isResetting ? 'danger' : 'quiet'}
      icon={isResetting ? undefined : 'undo'}
      onPress={() => {
        if (isResetting) {
          resetAll()
        }
        onReset()
        setResetting(!isResetting)
      }}
      onBlur={() => setResetting(false)}
    >
      {isResetting ? `Reset ${count(changed, 'action')}` : 'Reset all…'}
    </Button>
  )
}
