import type { FC } from 'react'

import { TextArea } from '@components/controls'

/** The most characters, as the core has them: all of it goes to an AI app at its start, where there is little room. */
const MOST = 1000

interface InstructionsFieldProps {
  readonly value: string
  readonly onChange: (value: string) => void
}

/** What the person asks of every AI app in the project. It says how much room is left, because what is longer goes into a document. */
export const InstructionsField: FC<InstructionsFieldProps> = ({ value, onChange }) => (
  <TextArea
    label="Instructions for AI"
    isOptional
    rows={4}
    placeholder={'For example:\nWrite in simple English.\nAsk me before you close a ticket.'}
    help={`AI apps are told to follow this in the project, and only you can change it. ${value.length.toLocaleString('en')} of ${MOST.toLocaleString('en')} characters.`}
    value={value}
    onChange={onChange}
    maxLength={MOST}
  />
)
