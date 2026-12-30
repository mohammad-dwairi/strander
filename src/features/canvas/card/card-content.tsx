import type { FC } from 'react'

import { Icon } from '@components/controls'
import { KindIcon } from '@records/item'
import styles from '../board/board.module.css'
import type { CardProps } from './card'
import { GroupLabel } from './group-label'
import { ItemInCard } from './item-in-card'
import { ShapeContent } from './shape-content'
import { TextContent } from './text-content'

type CardContentProps = Pick<CardProps, 'node' | 'item' | 'place' | 'writings' | 'isAlone' | 'isDrawn' | 'editing'>

/** What stands in a node: the text of a card or a sheet, an item, a shape, or the label of a group. */
export const CardContent: FC<CardContentProps> = ({ node, item, place, writings, isAlone, isDrawn, editing }) => {
  // A text gets higher while it is written, and has nothing to scroll.
  const scrolls = (isAlone && !editing) || undefined
  switch (node.type) {
    case 'group':
      return (node.label || editing) && <GroupLabel label={node.label} editing={editing} />
    case 'shape':
      return <ShapeContent node={node} isDrawn={isDrawn} editing={editing} />
    case 'page':
      return (
        <>
          <div className={styles.name}>
            <Icon name="sheet" />
            <span>Sheet</span>
          </div>
          <div className={styles.content} data-paper={node.paper} data-texture data-scrolls={scrolls}>
            {isDrawn && <TextContent text={node.text} isSheet editing={editing} />}
          </div>
        </>
      )
    case 'text':
      return (
        isDrawn && (
          <div className={styles.content} data-scrolls={scrolls}>
            <TextContent text={node.text} editing={editing} />
          </div>
        )
      )
    case 'item':
      return (
        <>
          <div className={styles.name}>
            {item && <KindIcon kind={item.kind} />}
            <span>{item?.title}</span>
          </div>
          {isDrawn && (
            <div className={styles.content} data-scrolls={isAlone || undefined}>
              <ItemInCard item={item} place={place} writings={writings} isEditing={editing !== undefined} />
            </div>
          )}
        </>
      )
  }
}
