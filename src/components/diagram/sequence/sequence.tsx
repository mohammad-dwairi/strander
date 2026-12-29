import { type FC, useMemo } from 'react'

import { DiagramError, drawSequence } from '@components/diagram-text'
import { Undrawn } from '../undrawn'
import { Drawing } from './drawing'

interface SequenceProps {
  readonly text: string
}

/** A sequence diagram that is written as Mermaid. One that cannot be read is shown as it was written, with the reason. */
export const Sequence: FC<SequenceProps> = ({ text }) => {
  const drawing = useMemo(() => {
    try {
      return drawSequence(text)
    } catch (error) {
      if (error instanceof DiagramError) {
        return error.message
      }
      throw error
    }
  }, [text])
  if (typeof drawing !== 'string') {
    return <Drawing drawing={drawing} />
  }
  return <Undrawn text={text} reason={drawing} />
}
