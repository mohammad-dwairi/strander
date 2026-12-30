import type { FC } from 'react'

import { TextField } from '@components/controls'
import { initialsOf } from '@components/face'
import styles from './naming.module.css'

/** What a workspace is called, as it is being typed. */
export interface Named {
  readonly name: string
  /** Nothing until the person types some, so that they follow the name. */
  readonly initials: string | null
}

/** What is kept of it. Whoever empties the letters gets those of the name again. */
export const calledOf = ({ name, initials }: Named): Named => ({
  name: name.trim(),
  initials: initials?.trim() || null
})

interface NamingProps {
  readonly value: Named
  readonly onChange: (named: Named) => void
}

/** The name of a workspace and the letters of its badge. */
export const Naming: FC<NamingProps> = ({ value, onChange }) => {
  const ofName = initialsOf(value.name)
  return (
    <div className={styles.naming}>
      <TextField
        label="Name"
        value={value.name}
        onChange={(name) => onChange({ ...value, name })}
        validate={(name) => (name.trim() ? null : 'Give the workspace a name.')}
        maxLength={80}
        autoFocus
      />
      <TextField
        label="Badge"
        value={value.initials ?? ofName}
        onChange={(initials) => onChange({ ...value, initials })}
        placeholder={ofName}
        maxLength={2}
        isSelectedOnFocus
      />
    </div>
  )
}
