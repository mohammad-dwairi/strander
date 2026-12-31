import type { FC, ReactNode } from 'react'

import { copyLink } from '@components/clipboard'
import { afterClosing, type CodeMenu } from '@components/code'
import { Icon, MenuItem } from '@components/controls'
import { fileAddress, nameOfFile, withLines } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'

export interface LineItemsProps {
  readonly text: NonNullable<CodeMenu['text']>
  /** The file, named with the folder that it is in. */
  readonly file: string
  /** The last commit, and the file as that has it. */
  readonly head?: string | null
  readonly before?: string | null
  /** What else can be done with the lines. */
  readonly forLines?: (code: TourCode) => ReactNode
  readonly onClose: () => void
}

/** What can be done with the lines that are selected, wherever they are named from then on. */
export const LineItems: FC<LineItemsProps> = ({ text, file, head, before, forLines, onClose }) => {
  const { from, to } = text.lines
  // Only what is committed can be compared with later.
  const commit = head && before != null && text.isSameAs(before) ? head : undefined
  return (
    <>
      <MenuItem
        icon={<Icon name="link" />}
        name={from === to ? 'Copy link to this line' : 'Copy link to these lines'}
        onAction={afterClosing(onClose, () =>
          copyLink(nameOfFile(file), withLines(fileAddress(file), { from, to, commit }))
        )}
      />
      {forLines?.({ file, lines: { from, to }, commit: commit ?? null, side: null })}
    </>
  )
}
