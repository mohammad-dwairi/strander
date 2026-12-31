import type { ComponentProps, FC } from 'react'
import { Input, SearchField, type SearchFieldProps } from 'react-aria-components'

import { Icon } from '../icon'
import fields from './fields.module.css'
import styles from './find-field.module.css'

interface FindFieldProps
  extends
    Pick<SearchFieldProps, 'value' | 'onChange' | 'autoFocus'>,
    Pick<ComponentProps<typeof Input>, 'ref' | 'onKeyDown'> {
  /** What it finds and by what, such as "Find by name". It stands in the field while that is empty too. */
  readonly label: string
}

/** What is typed in it narrows a list that is on screen. */
export const FindField: FC<FindFieldProps> = ({ label, ref, onKeyDown, ...props }) => (
  <SearchField {...props} aria-label={label} className={styles.field}>
    <Icon name="find" />
    <Input ref={ref} placeholder={label} onKeyDown={onKeyDown} className={`${fields.input} ${styles.input}`} />
  </SearchField>
)
