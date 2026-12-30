import type { FC } from 'react'

import { useProjectColour } from '@components/appearance'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import styles from './page-frame.module.css'
import { useIsPageLight } from './use-is-page-light'

export interface PageFrameProps {
  readonly place: ItemOfPlace
  readonly title: string
  /** With another one the page is drawn anew. */
  readonly revision: number
  /** Whether it is in the other one of the two themes, because the person asked for that. */
  readonly isTurned?: boolean
  /** Whether it is only a picture of the page, as in a document or on a card. */
  readonly isPicture?: boolean
}

/**
 * A page of HTML that an AI app made, in a frame that keeps it from everything else. The window never has what is written in
 * it: the frame asks the core for it, which seals it a second time, `src-tauri/src/html_pages/show.rs`.
 */
export const PageFrame: FC<PageFrameProps> = ({
  place: { workspaceId, projectId, id },
  title,
  revision,
  isTurned,
  isPicture = false
}) => {
  const isLight = useIsPageLight(isTurned)
  const colour = useProjectColour()
  const look = new URLSearchParams({
    theme: isLight ? 'light' : 'dark',
    ...(colour && { project: colour }),
    revision: String(revision)
  })
  return (
    <div data-picture={isPicture || undefined} inert={isPicture} className={styles.place}>
      <iframe
        title={title}
        src={`page://localhost/${workspaceId}/${projectId ?? '-'}/${id}?${look}`}
        sandbox=""
        referrerPolicy="no-referrer"
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- nothing else hides the bars of a sealed frame
        scrolling={isPicture ? 'no' : undefined}
        className={styles.frame}
      />
    </div>
  )
}
