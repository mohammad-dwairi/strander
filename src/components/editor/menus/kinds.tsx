import type { EditorView } from 'prosemirror-view'
import { type FC, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import { Icon } from '@components/controls'
import { shownKeys } from '@components/keymap'
import styles from '../editor.module.css'
import { findKinds, type Offer } from '../kinds'
import { pickKind, slashKey } from '../plugins'
import { useUnderLine } from './use-under-line'

/** The room that the list takes at most, in pixels. A part of the next one is in sight, so that it shows that there are more. */
const HEIGHT = 388

interface KindsProps {
  readonly view: EditorView
  readonly offer: Offer
  readonly from: number
  readonly query: string
  readonly chosen: number
}

export const Kinds: FC<KindsProps> = ({ view, offer, from, query, chosen }) => {
  const popover = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  useUnderLine(popover, view, from, HEIGHT)
  useLayoutEffect(() => {
    list.current?.children[chosen]?.scrollIntoView?.({ block: 'nearest' })
  }, [chosen])

  return createPortal(
    // A press in the list leaves the cursor where it is.
    <div ref={popover} className={`${styles.popover} ${styles.atLine}`} onMouseDown={(event) => event.preventDefault()}>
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
    </div>,
    document.body
  )
}

/** What makes the same without the menu. */
const typed = (kind: ReturnType<typeof findKinds>[number]) => (kind.id === 'link' ? shownKeys('link') : kind.typed)
