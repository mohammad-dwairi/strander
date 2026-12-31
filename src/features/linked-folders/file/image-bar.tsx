import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Hint, IconButton } from '@components/controls'
import styles from './image-page.module.css'

/** The smallest and the largest that an image is drawn. */
const LEAST = 0.05

const MOST = 8

const STEP = 1.25

interface ImageBarProps {
  /** Which of the images it is, from 0. */
  readonly at: number
  readonly count: number
  readonly onGo: (at: number) => void
  readonly scale: number
  /** Draws it that large, or without a number as large as there is room. */
  readonly onScale: (scale?: number) => void
}

/** The way to the images beside this one, and how large it is drawn. */
export const ImageBar: FC<ImageBarProps> = ({ at, count, onGo, scale, onScale }) => {
  const level = `${Math.round(scale * 100)}%`
  return (
    <div role="toolbar" aria-label="Image" className={styles.bar}>
      {count > 1 && at >= 0 && (
        <>
          <IconButton icon="chevron-left" label="Previous image" isDisabled={at === 0} onPress={() => onGo(at - 1)} />
          <span aria-live="polite" className={styles.count}>
            {at + 1} of {count} images
          </span>
          <IconButton
            icon="chevron-right"
            label="Next image"
            isDisabled={at === count - 1}
            onPress={() => onGo(at + 1)}
          />
          <span className={styles.line} />
        </>
      )}
      <IconButton icon="minus" label="Zoom out" onPress={() => onScale(Math.max(LEAST, scale / STEP))} />
      <Button aria-label={`Actual size, now ${level}`} className={styles.level} onPress={() => onScale(1)}>
        <Hint text="Actual size" saysMore>
          {level}
        </Hint>
      </Button>
      <IconButton icon="plus" label="Zoom in" onPress={() => onScale(Math.min(MOST, scale * STEP))} />
      <IconButton icon="fit" label="Zoom to fit" onPress={() => onScale()} />
    </div>
  )
}
