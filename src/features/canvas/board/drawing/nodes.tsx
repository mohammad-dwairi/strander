import type { FC } from 'react'

import { lengthOf, MOST_TEXT, textLength } from '@records/canvas'
import { Card } from '../../card'
import { useBoardModel } from '../state/board-model'

/** From farther away a text is a grey line, and hundreds of them make every move slow. */
const READABLE = 0.2

/** The nodes, in the order of their ids, which stays when one comes to the front: only its level changes. */
export const Nodes: FC = () => {
  const { state, doing } = useBoardModel()
  const { place, writings, fresh, saved, nodes, itemOf, selected, view, isSeen, live, editing } = state
  const over = live.line?.over
  return nodes
    .map((node, level) => ({ node, level }))
    .toSorted((a, b) => (a.node.id < b.node.id ? -1 : 1))
    .map(({ node, level }) => (
      <Card
        key={node.id}
        node={node}
        level={level}
        item={itemOf(node)}
        place={place}
        writings={writings}
        isFresh={fresh.has(node.id)}
        isSelected={selected.has(node.id)}
        isAlone={selected.size === 1 && selected.has(node.id)}
        isDrawn={view.scale >= READABLE && isSeen(node)}
        target={over?.id === node.id ? over.side : undefined}
        editing={
          node.id === editing?.id
            ? {
                onText: (text, part) => doing.type(node.id, text, part),
                most: MOST_TEXT - textLength(saved) + lengthOf(node),
                at: editing.at
              }
            : undefined
        }
      />
    ))
}
