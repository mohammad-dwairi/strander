import type { Node } from 'prosemirror-model'
import type { ReactNode } from 'react'

import { nodes } from '../schema'
import styles from './template-picture.module.css'

/** A block of a template in small: its words, and a line where the person writes. */
export const drawn = (node: Node, at: number): ReactNode => {
  switch (node.type) {
    case nodes.heading:
      return (
        <span key={at} className={styles.heading}>
          {node.textContent}
        </span>
      )
    case nodes.bullet_list:
      return node.children.map((_, row) => (
        <span key={`${at}-${row}`} className={styles.task}>
          <span className={styles.line} />
        </span>
      ))
    case nodes.answer:
      return (
        <span key={at} className={styles.answer}>
          {node.child(0).textContent}
          <span className={styles.line} />
        </span>
      )
    case nodes.table:
      return (
        <span key={at} className={styles.table}>
          {node.children.map((row, y) =>
            row.children.map((cell, x) => <span key={`${y}-${x}`}>{cell.textContent}</span>)
          )}
        </span>
      )
    case nodes.walkthrough:
      return node.children.map((step, number) => (
        <span key={`${at}-${number}`} data-number={number + 1} className={styles.step}>
          {step.child(0).textContent}
          <span className={styles.line} />
        </span>
      ))
    default:
      return <span key={at} className={styles.line} />
  }
}
