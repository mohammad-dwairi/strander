import type { FC } from 'react'

import { type Bar, Sketch } from './sketch'

const scrumBars: readonly Bar[] = [
  [0, 0, 80, 10, 'doing'],
  [0, 14, 80, 10, 'doing'],
  [0, 32, 80, 8],
  [0, 44, 80, 8],
  [0, 56, 80, 8],
  [94, 0, 28, 24],
  [128, 0, 28, 16, 'doing'],
  [162, 0, 28, 30, 'done']
]

export const ScrumSketch: FC = () => <Sketch bars={scrumBars} />
