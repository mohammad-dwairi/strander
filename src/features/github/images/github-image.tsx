import type { FC } from 'react'

import { Button, Icon } from '@components/controls'
import { useDrawing } from '@components/image'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { usePullRequestImage } from '@records/pull-request'
import styles from './images.module.css'

export interface GitHubImageProps {
  readonly codebase: CodebaseOfProject
  readonly address: string
  readonly says: string
  /** As the text says it, in pixels. Without it, it is as wide as it was made. */
  readonly width?: number
  /** Opens the pull request on GitHub. */
  readonly onGitHub: () => void
}

/**
 * An image of a text on GitHub, or a line in its place when it is not on GitHub's own servers or did not load. It is
 * drawn on a canvas, so that the window never has to load one from anywhere.
 */
export const GitHubImage: FC<GitHubImageProps> = ({ codebase, address, says, width, onGitHub }) => {
  const { data, isError } = usePullRequestImage(codebase, address)
  const { canvas, is } = useDrawing(data)
  const isFailed = isError || is === 'failed'
  const name = says.trim() || 'An image'
  return (
    <>
      <canvas
        ref={canvas}
        role="img"
        aria-label={name}
        hidden={is !== 'drawn'}
        style={{ width }}
        className={styles.image}
      />
      {is !== 'drawn' && (
        <span aria-busy={!isFailed} className={styles.line}>
          <Icon name="image" />
          <span className={styles.name}>{name}</span>
          {isFailed && (
            <Button kind="quiet" onPress={onGitHub}>
              Show on GitHub
            </Button>
          )}
        </span>
      )}
    </>
  )
}
