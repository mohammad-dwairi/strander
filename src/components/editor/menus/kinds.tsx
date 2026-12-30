import type { EditorView } from 'prosemirror-view'
import { type FC, useLayoutEffect, useRef, useState } from 'react'
import { Popover, type PopoverProps } from 'react-aria-components'

import { Icon } from '@components/controls'
import { shownKeys } from '@components/keymap'
import styles from '../editor.module.css'
import { findKinds, type Offer } from '../kinds'
import { pickKind, slashKey } from '../plugins'
import { scaleOf } from '../view'

/** The room that the list takes at most, in pixels. */
const HEIGHT = 402

interface KindsProps {
  readonly view: EditorView
  readonly offer: Offer
  readonly from: number
  readonly query: string
  readonly chosen: number
}

export const Kinds: FC<KindsProps> = ({ view, offer, from, query, chosen }) => {
  const anchor = useRef<HTMLSpanElement>(null)
  // Chosen once: a list that gets shorter as the person types would go from one side of the line to the other.
  const [placement] = useState<PopoverProps['placement']>(() => {
    const { top, bottom } = view.coordsAtPos(from)
    const below = window.innerHeight - bottom
    return below < HEIGHT && below < top ? 'top start' : 'bottom start'
  })
  const list = useRef<HTMLUListElement>(null)
  // Before the popover looks where its anchor is.
  useLayoutEffect(() => {
    const element = anchor.current!
    const page = element.offsetParent?.getBoundingClientRect()
    const { left, top, bottom } = view.coordsAtPos(from)
    const scale = scaleOf(element.offsetParent)
    element.style.left = `${(left - (page?.left ?? 0)) / scale}px`
    element.style.top = `${(top - (page?.top ?? 0)) / scale}px`
    element.style.height = `${(bottom - top) / scale}px`
  }, [view, from])
  useLayoutEffect(() => {
    list.current?.children[chosen]?.scrollIntoView?.({ block: 'nearest' })
  }, [chosen])

  return (
    <>
      <span ref={anchor} className={styles.anchor} />
      <Popover
        triggerRef={anchor}
        isOpen
        isNonModal
        placement={placement}
        shouldFlip={false}
        maxHeight={HEIGHT}
        className={styles.popover}
        // A press in the list leaves the cursor where it is.
        onMouseDown={(event) => event.preventDefault()}
      >
        <ul ref={list} id={styles.kinds} role="listbox" aria-label="Add" className={styles.kinds}>
          {findKinds(offer, query).map((kind, place) => (
            <li
              key={kind.id}
              id={`${styles.kinds}-${place}`}
              role="option"
              aria-selected={place === chosen}
              className={styles.kind}
              onMouseMove={() => {
                if (place !== chosen) {
                  view.dispatch(view.state.tr.setMeta(slashKey, { chosen: place }))
                }
              }}
              onClick={() => pickKind(view, kind)}
            >
              <Icon name={kind.icon} />
              <span>{kind.name}</span>
              {typed(kind) && <kbd>{typed(kind)}</kbd>}
            </li>
          ))}
        </ul>
      </Popover>
    </>
  )
}

/** What makes the same without the menu. */
const typed = (kind: ReturnType<typeof findKinds>[number]) => (kind.id === 'link' ? shownKeys('link') : kind.typed)
