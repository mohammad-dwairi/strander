import type { FC } from 'react'

import type { PinnedKind } from '@ipc/types/pinned-kind'
import { CanvasPicture } from './canvas-picture'
import styles from './cards.module.css'
import { DocumentPicture } from './document-picture'
import { PagePicture } from './page-picture'
import { ScratchPicture } from './scratch-picture'
import { TourPicture } from './tour-picture'
import { TrackerPicture } from './tracker-picture'

interface KindPictureProps {
  readonly kind: PinnedKind
}

const pictures: Readonly<Record<PinnedKind, FC>> = {
  document: DocumentPicture,
  canvas: CanvasPicture,
  page: PagePicture,
  tour: TourPicture,
  scratch: ScratchPicture,
  tracker: TrackerPicture
}

/**
 * What a kind of thing looks like from far away. It shows nothing of what is in it. None is of gray lines alone, which
 * look like something that still loads.
 */
export const KindPicture: FC<KindPictureProps> = ({ kind }) => {
  const Picture = pictures[kind]
  return (
    <span aria-hidden className={styles.picture}>
      <Picture />
    </span>
  )
}
