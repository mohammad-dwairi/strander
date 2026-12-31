import type { FC } from 'react'

import { NewForm } from './new-form'
import type { NewItemProps } from './new-item'

/** Asks for a new tour of code. */
export const NewTour: FC<NewItemProps> = ({ code, ...props }) => (
  <NewForm
    {...props}
    sign={{ icon: 'tour', of: 'tour' }}
    about="Leads through code, one step after the other. You write why, and point at the lines."
    contentOf={() => ({ kind: 'tour', text: '', pull: null, steps: code ? [{ title: '', text: '', code }] : [] })}
  />
)
