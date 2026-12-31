import type { FC } from 'react'

import { Editor } from '@components/editor'
import { Markdown } from '@components/markdown'
import { longest } from '@records/canvas'
import type { CardEditing } from './card-editing'

export interface TextContentProps {
  readonly text: string
  /** Whether it is a sheet of paper, which has everything that a document has. */
  readonly isSheet?: boolean
  readonly editing?: CardEditing
}

/** The text of a card or a sheet, which is written where it is read. */
export const TextContent: FC<TextContentProps> = ({ text, isSheet, editing }) => {
  if (!editing) {
    return text && <Markdown text={text} level={2} />
  }
  const shared = {
    text,
    onChange: (text: string) => editing.onText(text),
    level: 2,
    placeholder: 'Write, or press / to add something.',
    autoFocus: true
  } as const
  return isSheet ? (
    <Editor
      {...shared}
      label="Sheet"
      maxLength={Math.min(longest.page, editing.most)}
      hasScreens
      isPage
      startsAt={editing.at ?? 'end'}
    />
  ) : (
    <Editor {...shared} label="Card" maxLength={Math.min(longest.card, editing.most)} isInCard />
  )
}
