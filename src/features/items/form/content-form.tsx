import { type FC, useState } from 'react'

import { Editor } from '@components/editor'
import { isBlank, textWord } from '@records/item'
import type { ItemFormProps } from './item-form'

export interface ContentFormProps extends ItemFormProps {
  /** Whether it is in a card of a canvas, where there is less room. */
  readonly isInCard?: boolean
}

/** What an item says without its name. A canvas, a page of HTML and a tour have views of their own. */
export const ContentForm: FC<ContentFormProps> = ({ draft, fresh, comments, onChange, isInCard = false }) => {
  const { content } = draft
  // One that has nothing written in it is there to be written.
  const [wasBlank] = useState(() => isBlank(content))
  if (content.kind === 'canvas' || content.kind === 'page' || content.kind === 'tour') {
    return null
  }
  const isScratch = content.kind === 'scratch'
  return (
    <Editor
      label={isScratch ? 'Scratch' : textWord}
      text={content.text}
      onChange={(text) => onChange({ ...draft, content: { ...content, text } })}
      level={2}
      placeholder={`Write${isScratch ? ' anything' : ''}, or press / to add something.`}
      maxLength={50_000}
      keepsLines={isScratch}
      hasScreens={!isScratch}
      hasTemplates={!isScratch && !isInCard}
      isPage={!isInCard}
      isInCard={isInCard}
      autoFocus={wasBlank || isScratch || isInCard}
      marked={fresh?.get(textWord)}
      comments={comments}
    />
  )
}
