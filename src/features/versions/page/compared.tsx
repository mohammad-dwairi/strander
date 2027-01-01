import type { FC } from 'react'

import { Banner } from '@components/controls'
import { ComparedSides, ComparedText, useComparison } from '@components/markdown'
import styles from './version-page.module.css'

export interface ComparedProps {
  readonly texts: readonly [before: string, after: string]
  readonly names: readonly [before: string, after: string]
  readonly areSides: boolean
}

/** What changed from one version to another. */
export const Compared: FC<ComparedProps> = ({ texts, names, areSides }) => {
  const comparison = useComparison(...texts)
  if (comparison === 'waiting') {
    return null
  }
  if (comparison === 'refused') {
    return <Banner kind="info">The texts are too long to compare.</Banner>
  }
  return (
    <>
      {comparison.changes === 0 && <p className={styles.same}>{`${names[0]} and ${names[1]} say the same.`}</p>}
      {areSides ? <ComparedSides comparison={comparison} names={names} /> : <ComparedText comparison={comparison} />}
    </>
  )
}
