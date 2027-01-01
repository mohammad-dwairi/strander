import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { type FC, use } from 'react'

import { LiveContext } from '@components/links'
import { linkAlone, showAs } from '../commands'
import { chooseLink, LinkMenu, openLink } from '../links'
import { AimBar, BlockHandle, FormatBar, SlashMenu, TableMenu } from '../menus'
import { Start } from '../start'
import type { SurfaceProps } from './surface-props'
import type { useLinkOptions } from './use-link-options'

interface TextMenusProps extends Pick<
  SurfaceProps,
  'level' | 'hasScreens' | 'hasTemplates' | 'isInCard' | 'isField' | 'comments'
> {
  readonly view: EditorView
  readonly state: EditorState
  readonly options: ReturnType<typeof useLinkOptions>
  /** Whether the address of a link is asked for. */
  readonly isLinking: boolean
  readonly onLinking: (isLinking: boolean) => void
  readonly run: (command: Command) => void
}

/** The menus that come up in a text, where the cursor or the pointer is. */
export const TextMenus: FC<TextMenusProps> = ({
  view,
  state,
  level,
  hasScreens = false,
  hasTemplates = false,
  isInCard = false,
  isField = false,
  comments,
  options,
  isLinking,
  onLinking,
  run
}) => {
  const hasLive = use(LiveContext) !== undefined
  return (
    <>
      {hasTemplates && <Start view={view} state={state} hasLive={hasLive} run={run} />}
      {!isInCard && !isField && <BlockHandle view={view} state={state} level={level} />}
      {!isField && <SlashMenu view={view} state={state} offer={{ level, hasScreens, hasLive }} />}
      <TableMenu view={view} state={state} />
      <FormatBar
        view={view}
        state={state}
        level={level}
        isLinking={isLinking}
        onLinking={onLinking}
        isQuiet={isField}
        onComment={comments?.onAdd}
      />
      <AimBar view={view} state={state} run={run} />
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
  )
}
