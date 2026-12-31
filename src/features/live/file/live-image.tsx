import type { FC } from 'react'

import { useDrawing } from '@components/image'
import type { LinkedFolderOfProject } from '@ipc/types/linked-folder-of-project'
import { LINKS_AGAIN, nameOf } from '@records/codebase'
import { useLinkedImage } from '@records/linked-folder'
import { errorWords } from '@records/words'
import styles from '../live.module.css'

/** The longest side that is drawn, in pixels, which is the width of a text on a sharp screen. */
const LONGEST_SIDE = 1_536

interface LiveImageProps {
  /** Those that can have it. */
  readonly folders: readonly LinkedFolderOfProject[]
  readonly path: string
}

/** An image of a linked folder, as wide as the text at most. */
export const LiveImage: FC<LiveImageProps> = ({ folders: [folder, ...others], path }) => {
  const { data, error, isPlaceholderData } = useLinkedImage({ folder, path }, LINKS_AGAIN)
  const { canvas, is, size } = useDrawing(data, LONGEST_SIDE)
  if (error && others.length > 0) {
    return <LiveImage key={others[0].id} folders={others} path={path} />
  }
  if (error) {
    return <p className={styles.rest}>{errorWords(error)}</p>
  }
  if (is === 'failed' && !isPlaceholderData) {
    return <p className={styles.rest}>This image cannot be shown.</p>
  }
  return (
    <div aria-busy={is !== 'drawn' || isPlaceholderData} className={size ? undefined : styles.waiting}>
      {/* What is drawn is not in what is saved of a copy, which loads no image. */}
      <canvas
        ref={canvas}
        role="img"
        aria-label={nameOf(path)}
        hidden={!size}
        data-only-here
        className={styles.image}
      />
    </div>
  )
}
