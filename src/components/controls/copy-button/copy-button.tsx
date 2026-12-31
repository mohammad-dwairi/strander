import { type FC, type RefObject, useState } from 'react'

import { copyText } from '@components/clipboard'
import { IconButton } from '../button'

interface CopyButtonProps {
  /** What it does, for assistive technology. */
  readonly label: string
  readonly text: string
  /** Where the text, or what stands for it, is on screen. */
  readonly shown: RefObject<HTMLElement | null>
  readonly onCopied?: () => void
}

/** Copies a text, and says so once it has. */
export const CopyButton: FC<CopyButtonProps> = ({ label, text, shown, onCopied }) => {
  const [isCopied, setCopied] = useState(false)
  return (
    <IconButton
      icon={isCopied ? 'check' : 'copy'}
      label={isCopied ? 'Copied' : label}
      onPress={() => {
        const isDone = copyText(text, shown.current!)
        setCopied(isDone)
        if (isDone) {
          onCopied?.()
        }
      }}
    />
  )
}
