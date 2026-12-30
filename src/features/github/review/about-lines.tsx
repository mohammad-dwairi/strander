import type { FC } from 'react'

import { CodePreview } from '@components/code'
import { Button } from '@components/controls'
import type { Remark } from '@ipc/types/remark'
import { FileIcon, nameOf } from '@records/codebase'
import { linesWords } from '@records/pull-request'
import styles from './talk.module.css'

interface AboutLinesProps {
  readonly remark: Remark
  readonly path: string
  readonly onOpenFile: (path: string) => void
}

/** The file and the lines that a comment is about, as they were when it was written. */
export const AboutLines: FC<AboutLinesProps> = ({ remark: { from, line, side, code }, path, onOpenFile }) => {
  const name = nameOf(path)
  const first = line === null ? 1 : line - code.length + 1
  return (
    <div className={styles.about}>
      <p className={styles.file}>
        <FileIcon name={name} />
        <strong title={path}>{name}</strong>
        {line !== null && <span>{linesWords({ side, from: from ?? line, to: line })}</span>}
        <Button kind="quiet" aria-label={`Show ${name} in Files`} onPress={() => onOpenFile(path)}>
          Show in Files
        </Button>
      </p>
      {code.length > 0 && (
        <div className={styles.code}>
          <CodePreview
            name={name}
            text={code.join('\n')}
            lines={code.map((text, at) => ({ text, number: first + at }))}
          />
        </div>
      )}
    </div>
  )
}
