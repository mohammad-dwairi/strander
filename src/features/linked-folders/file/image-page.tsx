import { type FC, type ReactNode, useEffect, useState } from 'react'

import { Banner } from '@components/controls'
import { useDrawing } from '@components/image'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import { foldersTo, nameOf, useCodeFolders } from '@records/codebase'
import { isImage, useLinkedImage, useNoteImageSize } from '@records/linked-folder'
import { errorWords } from '@records/words'
import { ImageBar } from './image-bar'
import styles from './image-page.module.css'
import problemStyles from './linked-file-page.module.css'
import { useFit } from './use-fit'

/** The longest side that is drawn, in pixels, which the largest photos of a phone have. */
const LONGEST_SIDE = 8_192

interface ImagePageProps extends LinkedFilePlace {
  /** Shows another image of the same folder in the place of this one. */
  readonly onInstead: (path: string) => void
  /** What stands there when it cannot be shown. */
  readonly otherwise: ReactNode
}

/** An image, as large as the page has room for, and the way to the others that are beside it. */
export const ImagePage: FC<ImagePageProps> = ({ folder, path, onInstead, otherwise }) => {
  const { data, error, isPlaceholderData, readAgain } = useLinkedImage({ folder, path })
  const { canvas, is, size } = useDrawing(data, LONGEST_SIDE)
  const { room, fit } = useFit(size)
  /** How large the person wants it. It is for this image alone. */
  const [wanted, setWanted] = useState<{ readonly of: string; readonly scale: number }>()
  const scale = wanted?.of === path ? wanted.scale : fit

  const noteSize = useNoteImageSize()
  const isShown = is === 'drawn' && !isPlaceholderData
  useEffect(() => {
    if (isShown && size) {
      noteSize({ folder, path }, size)
    }
  }, [noteSize, folder, path, isShown, size])

  const parent = foldersTo(path).at(-1) ?? ''
  const { data: folders } = useCodeFolders(folder, parent ? [parent] : [])
  const beside = (folders?.find((one) => one.path === parent)?.entries ?? [])
    .filter(({ name, isFolder }) => !isFolder && isImage(name))
    .map(({ name }) => (parent ? `${parent}/${name}` : name))

  if (error && error.code !== 'code.no-image') {
    return (
      <article aria-label={nameOf(path)} className={problemStyles.note}>
        <Banner onRetry={readAgain}>{errorWords(error)}</Banner>
      </article>
    )
  }
  if (error || (is === 'failed' && !isPlaceholderData)) {
    return otherwise
  }
  return (
    <article aria-label={nameOf(path)} aria-busy={!isShown} className={styles.page}>
      {/* A person who uses the keys alone moves what is larger than the room with them. */}
      <div ref={room} role="group" aria-label="Image" tabIndex={0} className={styles.room}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={nameOf(path)}
          hidden={!size}
          style={size && { width: size.width * scale, height: size.height * scale }}
          className={styles.image}
        />
      </div>
      <ImageBar
        at={beside.indexOf(path)}
        count={beside.length}
        onGo={(at) => onInstead(beside[at])}
        scale={scale}
        onScale={(scale) => setWanted(scale === undefined ? undefined : { of: path, scale })}
      />
    </article>
  )
}
