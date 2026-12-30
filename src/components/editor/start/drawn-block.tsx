import type { Node } from 'prosemirror-model'
import type { ReactNode } from 'react'

import { nodes } from '../schema'
import styles from './template-picture.module.css'

const wordsOf = (node: Node) => node.textContent

/** The blocks within a block, in their order. */
const within = (node: Node, draw: (child: Node, at: number) => ReactNode) => node.children.map(draw)

/** A block of a template in small: its words, and a line where the person writes. */
export const drawn = (node: Node, at: number): ReactNode => {
  switch (node.type) {
    case nodes.heading:
      return (
        <span key={at} className={styles.heading}>
          {wordsOf(node)}
        </span>
      )
    case nodes.bullet_list:
      return within(node, (_, row) => (
        <span key={`${at}-${row}`} className={styles.task}>
          <span className={styles.line} />
        </span>
      ))
    case nodes.answer:
      return (
        <span key={at} className={styles.answer}>
          {wordsOf(node.child(0))}
          <span className={styles.line} />
        </span>
      )
    case nodes.table:
      return (
        <span key={at} className={styles.table}>
          {within(node, (row, y) => within(row, (cell, x) => <span key={`${y}-${x}`}>{wordsOf(cell)}</span>))}
        </span>
      )
    case nodes.walkthrough:
      return within(node, (step, number) => (
        <span key={`${at}-${number}`} data-number={number + 1} className={styles.step}>
          {wordsOf(step.child(0))}
          <span className={styles.line} />
        </span>
      ))
    default:
      return <span key={at} className={styles.line} />
  }
}
