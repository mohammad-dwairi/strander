import type { FC } from 'react'

import { type Bar, Sketch } from './sketch'

const simpleBars: readonly Bar[] = [
  [0, 0, 58, 14],
  [0, 18, 58, 14],
  [66, 0, 58, 14, 'doing'],
  [132, 0, 58, 14, 'done'],
  [0, 42, 58, 14],
  [66, 42, 58, 14, 'doing'],
  [132, 42, 58, 14, 'done']
]

export const SimpleSketch: FC = () => <Sketch bars={simpleBars} />
