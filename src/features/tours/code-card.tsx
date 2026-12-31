import { type FC, useState } from 'react'

import { Button, IconButton } from '@components/controls'
import { nameOfFile } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'
import { FileIcon } from '@records/codebase'
import { errorWords } from '@records/words'
import { CardCode, type CardCodeProps } from './card-code'
import styles from './code-card.module.css'
import { CodeNote } from './code-note'
import { LineCounts } from './line-counts'
import type { StillRightProps } from './still-right'
import type { FoundStop } from './stop'

export interface CodeCardProps extends Pick<CardCodeProps, 'lit' | 'isHeld'> {
  readonly code: TourCode
  readonly found: FoundStop
  /** The file of the step, while another one is shown that its text leads to. */
  readonly back?: { readonly name: string; readonly onBack: () => void }
  readonly onStillRight: StillRightProps['onStillRight']
  /** Opens the file in a tab of its own. */
  readonly onOpen?: () => void
  /** Begins a comment on the lines, where they can have one. */
  readonly onComment?: () => void
}

/** The code that a step is about, on a card beside its text. */
export const CodeCard: FC<CodeCardProps> = ({ code, found, back, onStillRight, onOpen, onComment, ...lit }) => {
  const [hasOld, setOld] = useState(false)
  const name = nameOfFile(code.file)
  const file = found.state === 'there' ? found.change?.file : undefined
  return (
    <section aria-label={name} aria-busy={found.state === 'reading'} className={styles.card}>
      <header className={styles.head}>
        <FileIcon name={name} />
        <h3 className={styles.name}>{name}</h3>
        <span className={styles.way}>{code.file.slice(0, -name.length - 1)}</span>
        {file && <LineCounts file={file} />}
        {back && <Button onPress={back.onBack}>{`Back to ${back.name}`}</Button>}
        {onComment && <IconButton icon="comment" label="Comment on these lines" onPress={onComment} />}
        {found.state === 'there' && onOpen && <IconButton icon="open" label="Open the file" onPress={onOpen} />}
      </header>
      <CodeNote
        code={code}
        found={found}
        hasOld={hasOld}
        onSwitchOld={() => setOld(!hasOld)}
        onStillRight={
          back
            ? undefined
            : (changed) => {
                setOld(false)
                onStillRight(changed)
              }
        }
      />
      {found.state === 'failed' && <p className={styles.nothing}>{errorWords(found.error)}</p>}
      {found.state === 'there' && <CardCode name={name} found={found} hasOld={hasOld} {...lit} />}
    </section>
  )
}
