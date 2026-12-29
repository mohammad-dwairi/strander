import { type FC, useMemo, useState } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'

import { MarkdownTree, screensOf, Source, useTree } from '@components/markdown'
import type { Screens } from '@ipc/types/screens'
import { Controls, type Tool } from './controls'
import { Ink } from './ink'
import styles from './presentation.module.css'
import { useKeysOfPresentation } from './use-keys-of-presentation'
import { usePlace } from './use-place'
import { usePointer } from './use-pointer'
import { useScroller } from './use-scroller'
import { useStrokes } from './use-strokes'

export interface PresentationProps {
  readonly title: string
  /** Markdown that a person or an AI session wrote. */
  readonly text: string
  readonly screens: Screens
  /** Whether it is on smooth paper. */
  readonly hasTexture?: boolean
  readonly onEnd: () => void
}

/**
 * A text over the whole window, one part of it at a time, to show to others. A part that is higher than the window
 * scrolls, and no letter gets smaller for it. What is drawn over it goes with the part.
 */
export const Presentation: FC<PresentationProps> = ({ title, text, screens, hasTexture = false, onEnd }) => {
  const tree = useTree(text)
  const all = useMemo(
    () => (typeof tree === 'string' ? undefined : screensOf(tree, title, screens)),
    [tree, title, screens]
  )
  const count = all?.length ?? 1
  const [tool, setTool] = useState<Tool>()
  const toggle = (other: Tool) => setTool((tool) => (tool === other ? undefined : other))
  const { strokes, setStrokes, clear, undo } = useStrokes()
  const { at, isFromAfter, goTo } = usePlace(count, clear)
  const { scroller, move } = useScroller(at, isFromAfter, goTo)
  const { dot, isAwake, onPointerMove } = usePointer(tool)
  useKeysOfPresentation({ at, count, goTo, move, toggle, clear, undo })

  const screen = all?.[at]
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onEnd()
        }
      }}
      data-texture={hasTexture || undefined}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <Dialog aria-label={`Presenting ${title}`} className={styles.dialog}>
          <div
            className={styles.stage}
            data-tool={tool}
            data-awake={isAwake || undefined}
            onPointerMove={onPointerMove}
          >
            <div key={at} ref={scroller} className={styles.scroller}>
              <div className={styles.paper}>
                <div
                  className={styles.content}
                  data-opening={(screen?.title && screen.tree.children.length === 0) || undefined}
                >
                  {screen?.title && <h1 className={`selectable ${styles.title}`}>{screen.title}</h1>}
                  {screen && screen.tree.children.length > 0 && <MarkdownTree tree={screen.tree} level={2} isLarge />}
                  {tree === 'refused' && <Source text={text} />}
                </div>
                <Ink strokes={strokes} onChange={setStrokes} isDrawing={tool === 'draw'} />
              </div>
            </div>
            {tool === 'point' && <div ref={dot} aria-hidden className={styles.dot} />}
            <Controls
              at={at}
              count={count}
              tool={tool}
              hasDrawn={strokes.length > 0}
              goTo={goTo}
              toggle={toggle}
              clear={clear}
              onEnd={onEnd}
            />
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
