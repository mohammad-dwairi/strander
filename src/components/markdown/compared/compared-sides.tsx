import { type FC, useState } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import { Blocks } from './blocks'
import type { Comparison } from './compare'
import styles from './compared-sides.module.css'
import { foldedBlocks } from './folds'

export interface ComparedSidesProps {
  readonly comparison: Comparison
  /** What the two texts are called. */
  readonly names: readonly [before: string, after: string]
}

/** The two texts beside each other, each block beside what it became. What stayed the same is folded. */
export const ComparedSides: FC<ComparedSidesProps> = ({ comparison: { blocks }, names }) => {
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set())
  return (
    <div role="table" aria-label={`${names[0]} and ${names[1]}`} className={styles.sides}>
      <div role="row" className={styles.row}>
        {names.map((name) => (
          <span key={name} role="columnheader" className={styles.name}>
            {name}
          </span>
        ))}
      </div>
      {foldedBlocks(blocks, opened).map((row) =>
        row.is === 'fold' ? (
          <div key={row.at} role="row">
            <div role="cell">
              <Button className={styles.fold} onPress={() => setOpened(new Set([...opened, row.at]))}>
                <Icon name="expand" />
                {row.count} paragraphs stayed the same
              </Button>
            </div>
          </div>
        ) : (
          <div key={row.at} role="row" data-changed={row.block.isChanged || undefined} className={styles.row}>
            <div role="cell">
              <Blocks nodes={row.block.nodes} isWithout="added" />
            </div>
            <div role="cell">
              <Blocks nodes={row.block.nodes} isWithout="removed" />
            </div>
          </div>
        )
      )}
    </div>
  )
}
