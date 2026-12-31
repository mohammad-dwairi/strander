import type { ComponentProps, FC } from 'react'
import { Input, SearchField, type SearchFieldProps } from 'react-aria-components'

import { Icon, type IconName } from '../icon'
import fields from './fields.module.css'
import styles from './find-field.module.css'

interface FindFieldProps
  extends
    Pick<SearchFieldProps, 'value' | 'onChange' | 'autoFocus' | 'maxLength'>,
    Pick<ComponentProps<typeof Input>, 'ref' | 'onKeyDown' | 'onKeyDownCapture'> {
  /** What it finds and by what, such as "Find by name". */
  readonly label: string
  /** What stands in the field while it is empty, where that is not the label. */
  readonly placeholder?: string
  readonly icon?: IconName
}

/** What is typed in it narrows a list that is on screen. */
export const FindField: FC<FindFieldProps> = ({
  label,
  placeholder = label,
  icon = 'find',
  ref,
  onKeyDown,
  onKeyDownCapture,
  ...props
}) => (
  <SearchField {...props} aria-label={label} className={styles.field}>
    <Icon name={icon} />
    <Input
      ref={ref}
      placeholder={placeholder}
      onKeyDown={onKeyDown}
      onKeyDownCapture={onKeyDownCapture}
      className={`${fields.input} ${styles.input}`}
    />
  </SearchField>
)
