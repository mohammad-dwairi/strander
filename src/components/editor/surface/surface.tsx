import type { Command } from 'prosemirror-state'
import { type FC, type MouseEvent, use, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { LiveContext } from '@components/links'
import { useComments } from '../comments'
import styles from '../editor.module.css'
import { FieldTools } from '../menus'
import { mark, writeBelow } from '../plugins'
import { Drawn } from './drawn'
import type { SurfaceProps } from './surface-props'
import { TextMenus } from './text-menus'
import { keyOf } from './use-drawings'
import { useLinkOptions } from './use-link-options'
import { useLinked } from './use-linked'
import { usePointing } from './use-pointing'
import { useView } from './use-view'

/** The text itself, with the menus that belong to it. */
export const Surface: FC<SurfaceProps> = (props) => {
  const { label, level, maxLength, isPage = false, isInCard = false, isField = false, marked } = props
  const [isLinking, setLinking] = useState(false)
  const live = use(LiveContext)
  const hasLive = live !== undefined
  const { mount, view, state, isFull, drawings } = useView(props, hasLive)
  useEffect(() => {
    if (view) {
      mark(view, marked)
    }
  }, [view, marked])
  useLinked(view, state, live)
  usePointing(view, state)
  const options = useLinkOptions(view, state, hasLive)
  const onComment = useComments(view, props.comments)

  const run = (command: Command) => {
    if (!view) {
      return
    }
    command(view.state, view.dispatch)
    view.focus()
  }
  const onMouseDown = (event: MouseEvent) => {
    if (!view || event.button !== 0) {
      return
    }
    const { bottom } = view.dom.lastElementChild!.getBoundingClientRect()
    const isInText = view.dom.contains(event.target as Node)
    const isAround = event.target === event.currentTarget || isInText
    if (!isPage || !isAround || event.clientY <= bottom) {
      return
    }
    event.preventDefault()
    writeBelow(view)
  }

  return (
    <div
      className={styles.surface}
      data-page={isPage || undefined}
      data-in-card={isInCard || isField || undefined}
      onMouseDown={onMouseDown}
      onClick={(event) => {
        options.onClick(event)
        onComment(event)
      }}
      onKeyDown={options.onKeyDown}
    >
      {isField && <FieldTools label={label} view={view} state={state} run={run} onLink={() => setLinking(true)} />}
      <div ref={mount} className={isField ? styles.box : undefined} />
      {view && (
        <TextMenus
          {...props}
          view={view}
          state={state}
          options={options}
          isLinking={isLinking}
          onLinking={setLinking}
          run={run}
        />
      )}
      {isFull && (
        <p role="status" className={styles.full}>
          There is no more room here: this text holds {maxLength.toLocaleString('en')} characters at most.
        </p>
      )}
      {[...drawings].map(([place, drawing]) =>
        createPortal(<Drawn drawing={drawing} place={place} view={view} level={level} />, place, keyOf(place))
      )}
    </div>
  )
}
