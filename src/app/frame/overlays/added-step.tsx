import { type FC, useEffect } from 'react'

import { Button, IconButton } from '@components/controls'
import { KindIcon } from '@records/item'
import { useFrameModel } from '../model'
import styles from './added-step.module.css'

/** How long it stays while nobody does anything with it, in milliseconds. */
const STAYS = 12_000

/** Says that lines went into a tour, and leads there, while the person goes on in the code. */
export const AddedStep: FC = () => {
  const { state, ways } = useFrameModel()
  const { added, setAdded } = state.asks
  useEffect(() => {
    if (!added) {
      return
    }
    const timer = setTimeout(() => setAdded(undefined), STAYS)
    return () => clearTimeout(timer)
  }, [added, setAdded])
  if (!added) {
    return null
  }
  const { tour, step, problem } = added
  return (
    <div role="status" className={styles.added}>
      <KindIcon kind="tour" />
      <span className={styles.words}>
        {step ? `Step ${step} of “${tour.title}”` : (problem ?? 'It was not added.')}
      </span>
      {step && (
        <>
          <Button onPress={() => ways.takeBack(tour, step)}>Undo</Button>
          <Button onPress={() => ways.writeTour(tour.id, step)}>Write it</Button>
        </>
      )}
      <IconButton icon="close" label="Close" onPress={() => setAdded(undefined)} />
    </div>
  )
}
