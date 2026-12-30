import type { Command } from 'prosemirror-state'
import { type FC, type MouseEvent, use, useEffect } from 'react'
import { createPortal } from 'react-dom'

import { LiveContext } from '@components/links'
import { linkAlone, showAs } from '../commands'
import styles from '../editor.module.css'
import { chooseLink, LinkMenu, openLink } from '../links'
import { BlockHandle, FormatBar, SlashMenu, TableMenu } from '../menus'
import { mark, writeBelow } from '../plugins'
import { Start } from '../start'
import { Drawn } from './drawn'
import type { SurfaceProps } from './surface-props'
import { useLinkOptions } from './use-link-options'
import { useLinked } from './use-linked'
import { useView } from './use-view'

/** The text itself, with the menus that belong to it. */
export const Surface: FC<SurfaceProps> = (props) => {
  const { level, maxLength, hasScreens = false, isPage = false, isInCard = false, hasTemplates = false, marked } = props
  const live = use(LiveContext)
  const hasLive = live !== undefined
  const { mount, view, state, isFull, drawings } = useView(props, hasLive)
  useEffect(() => {
    if (view) {
      mark(view, marked)
    }
  }, [view, marked])
  useLinked(view, state, live)
  const options = useLinkOptions(view, state, hasLive)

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
      data-in-card={isInCard || undefined}
      onMouseDown={onMouseDown}
      onClick={options.onClick}
      onKeyDown={options.onKeyDown}
    >
      <div ref={mount} />
      {view && (
        <>
          {hasTemplates && <Start view={view} state={state} hasLive={hasLive} run={run} />}
          {!isInCard && <BlockHandle view={view} state={state} level={level} />}
          <SlashMenu view={view} state={state} offer={{ level, hasScreens, hasLive }} />
          <TableMenu view={view} state={state} />
          <FormatBar view={view} state={state} level={level} />
          {options.asked && (
            <LinkMenu
              at={options.asked.at}
              href={options.asked.link.href}
              words={state.doc.textBetween(options.asked.link.from, options.asked.link.to)}
              isInText={!linkAlone(state)}
              onOpen={openLink(state) ? () => run(openLink) : undefined}
              onShow={showAs('whole')(state) ? (form) => form !== 'link' && run(showAs(form)) : undefined}
              onReplace={() => void chooseLink(view)}
              onClose={options.close}
            />
          )}
        </>
      )}
      {isFull && (
        <p role="status" className={styles.full}>
          There is no more room here: this text holds {maxLength.toLocaleString('en')} characters at most.
        </p>
      )}
      {[...drawings].map(([place, drawing], key) =>
        createPortal(<Drawn drawing={drawing} place={place} view={view} level={level} />, place, `${key}`)
      )}
    </div>
  )
}
