import type { FC } from 'react'

import { Button } from '@components/controls'
import type { Tour } from '@ipc/types/tour'
import { leftOut } from './left-out'
import type { OpenPull } from './open-pull'
import styles from './slides.module.css'
import type { PullNow } from './use-pull'

export interface PullSizeProps {
  readonly tour: Tour
  readonly pull: PullNow
  readonly onOpenPull: OpenPull
}

/** How many names of files stand below the words before the rest is counted. */
const MOST = 6

/** Which pull request a tour leads through, and the files of it that no step is about, so that nobody takes it for all. */
export const PullSize: FC<PullSizeProps> = ({ tour, pull: { codebase, repository, number, read }, onOpenPull }) => {
  const files = leftOut(tour, read?.files ?? [])
  const open =
    codebase && ((path?: string) => onOpenPull(codebase.id, number, path === undefined ? undefined : { path }))
  return (
    <div className={styles.pull}>
      {open ? (
        <Button icon="pull-request" onPress={() => open()}>{`#${number} in ${repository}`}</Button>
      ) : (
        <p>{`#${number} in ${repository}`}</p>
      )}
      {files.length > 0 && (
        <p>
          Changed too, and not in this tour:
          {files.slice(0, MOST).map(({ path }) => (
            <button key={path} type="button" title={path} onClick={() => open?.(path)}>
              {path.slice(path.lastIndexOf('/') + 1)}
            </button>
          ))}
          {files.length > MOST && ` and ${files.length - MOST} more`}
        </p>
      )}
    </div>
  )
}
