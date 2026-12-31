import { type FC, use } from 'react'

import type { LineRange } from '@components/code'
import { Button } from '@components/controls'
import { withLines } from '@components/links'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useCommitOf } from '@records/git'
import styles from '../live.module.css'
import { Controls } from '../part'

interface StillRightProps {
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly now: LineRange
}

/** Says that the text is right about the lines as they are now. They are counted in the last commit from then on. */
export const StillRight: FC<StillRightProps> = ({ codebase, path, now }) => {
  const { href, onChange } = use(Controls)
  const commit = useCommitOf(onChange ? codebase : undefined, path)
  if (!onChange || commit === undefined) {
    return null
  }
  if (commit === null) {
    return <span className={styles.later}>Not committed yet</span>
  }
  return <Button onPress={() => onChange(withLines(href, { ...now, commit }))}>The text is still right</Button>
}
