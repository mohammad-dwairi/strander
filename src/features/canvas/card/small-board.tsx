import type { FC } from 'react'

import type { Canvas } from '@ipc/types/canvas'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { ItemSummary } from '@ipc/types/item-summary'
import { boundsOf, curveBetween, endsOf, headsAt } from '@records/canvas'
import { useItems } from '@records/item'
import styles from './item-content.module.css'

/** The words of a node without the signs of Markdown at the start of its lines and around its words. */
const wordsOf = (node: CanvasNode, items?: readonly ItemSummary[]) => {
  switch (node.type) {
    case 'text':
    case 'page':
      return node.text
        .replace(/^[ \t]*(#{1,6}|[-*+>]|\d+\.)[ \t]+/gm, '')
        .replace(/\*\*|~~|`/g, '')
        .slice(0, 400)
    case 'group':
      return node.label
    case 'shape':
      return node.name
    case 'item':
      return items?.find(({ id }) => id === node.itemId)?.title ?? ''
  }
}

interface SmallBoardProps {
  readonly canvas: Canvas
  readonly place: ItemOfPlace
  readonly hasWords: boolean
}

/** Another canvas, small and whole: where things are is seen, and their words where these are asked for. */
export const SmallBoard: FC<SmallBoardProps> = ({ canvas: { nodes, edges }, place, hasWords }) => {
  const items = useItems(place.workspaceId, hasWords ? place.projectId : undefined)
  const all = boundsOf(nodes)
  if (!all) {
    return <p className={styles.nothing}>Nothing is on it yet.</p>
  }
  const boxes = new Map(nodes.map((node) => [node.id, node]))
  const margin = 20
  return (
    <svg
      role="img"
      aria-label={`${nodes.length} cards and groups`}
      className={styles.board}
      // It is never larger than it is on its own board.
      style={{ maxWidth: all.width + 2 * margin }}
      viewBox={[all.x - margin, all.y - margin, all.width + 2 * margin, all.height + 2 * margin].join(' ')}
    >
      {nodes
        .toSorted((a, b) => Number(b.type === 'group') - Number(a.type === 'group'))
        .map((node) => {
          const { id, type, colour, x, y, width, height } = node
          const words = hasWords && wordsOf(node, items.data)
          return (
            <g key={id} data-colour={colour ?? undefined}>
              <rect data-type={type} className={styles.box} {...{ x, y, width, height }} rx="6" />
              {words && (
                <foreignObject {...{ x, y, width, height }}>
                  <p data-type={type} className={styles.words}>
                    {words}
                  </p>
                </foreignObject>
              )}
            </g>
          )
        })}
      {edges.map((edge) => {
        const ends = endsOf(edge, boxes.get(edge.fromNode)!, boxes.get(edge.toNode)!)
        return (
          <g key={edge.id} data-colour={edge.colour ?? undefined}>
            <path className={styles.edge} d={curveBetween(ends.from, ends.to, edge.bends).path} />
            {[ends.from, ends.to].flatMap((end, side) =>
              headsAt(end).map(({ path, look }, index) => (
                <path key={`${side}-${index}`} className={styles.head} data-look={look} d={path} />
              ))
            )}
          </g>
        )
      })}
    </svg>
  )
}
