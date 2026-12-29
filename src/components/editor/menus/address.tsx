import { type FC, type SubmitEvent, useState } from 'react'
import { Input, TextField } from 'react-aria-components'

import { typedAddress } from '@components/links'
import styles from '../editor.module.css'

interface AddressProps {
  readonly href: string
  /** Gets nothing when the link stays as it was. */
  readonly onDone: (href?: string) => void
}

/** Asks for the address of a link. An empty one takes the link away. */
export const Address: FC<AddressProps> = ({ href, onDone }) => {
  const [typed, setTyped] = useState(href)
  const [isWrong, setWrong] = useState(false)
  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    const address = typed.trim()
    if (!address) {
      return onDone('')
    }
    const whole = typedAddress(address)
    if (whole) {
      onDone(whole)
    } else {
      setWrong(true)
    }
  }
  return (
    <form
      className={styles.link}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onDone()
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onDone()
        }
      }}
    >
      <TextField
        aria-label="Address"
        value={typed}
        onChange={(address) => {
          setTyped(address)
          setWrong(false)
        }}
        autoFocus
        isInvalid={isWrong}
      >
        <Input placeholder="Paste or type an address" />
      </TextField>
      {isWrong && (
        <span role="alert" className={styles.wrong}>
          This is no web address.
        </span>
      )}
    </form>
  )
}
