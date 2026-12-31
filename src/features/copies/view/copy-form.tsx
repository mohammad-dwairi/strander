import { type CSSProperties, type FC, type ReactNode, useId } from 'react'
import { Checkbox, Heading, Label, Radio, RadioGroup } from 'react-aria-components'

import { Banner, Button, Buttons, Icon } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import styles from './copy-view.module.css'
import { type Format, formats } from './formats'

/** Something of Strander that the document shows. */
export interface PartOfCopy {
  readonly href: string
  readonly name: string
  readonly icon: ReactNode
  /** How much of it goes, or why it stays here. */
  readonly about: ReactNode
  /** Whether it goes with the copy. */
  readonly isIn: boolean
}

export interface CopyFormProps {
  readonly format: Format
  readonly onFormat: (format: Format) => void
  readonly parts: readonly PartOfCopy[]
  readonly onIn: (href: string, isIn: boolean) => void
  readonly error: CommandError | null
  readonly isPending: boolean
  /** Whether the document is still being read. */
  readonly isWaiting: boolean
  /** Whether it is too much to read, so that nobody can say what a copy would tell others. */
  readonly isRefused: boolean
  readonly onSave: () => void
  readonly onClose: () => void
  /** The colors of the window, which the copy beside it does not have. */
  readonly look: CSSProperties
}

const actionWords = (format: Format, isPending: boolean, hasFailed: boolean) => {
  if (isPending && format !== 'pdf') {
    return 'Saving…'
  }
  return hasFailed ? 'Try again' : formats[format].action
}

/** What a copy is saved as, and what goes with it. */
export const CopyForm: FC<CopyFormProps> = ({
  format,
  onFormat,
  parts,
  onIn,
  error,
  isPending,
  isWaiting,
  isRefused,
  onSave,
  onClose,
  look
}) => {
  const id = useId()
  return (
    <form
      style={look}
      className={styles.side}
      onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}
    >
      <Heading slot="title" className={styles.title}>
        Save a copy
      </Heading>
      <div className={styles.choices}>
        <RadioGroup value={format} onChange={(format) => onFormat(format as Format)} className={styles.group}>
          <Label className={styles.label}>Format</Label>
          {(Object.keys(formats) as Format[]).map((id) => (
            <Radio key={id} value={id} className={styles.choice}>
              <span aria-hidden className={styles.dot} />
              <span>
                <span className={styles.name}>{formats[id].name}</span>
                <span className={styles.about}>{formats[id].about}</span>
              </span>
            </Radio>
          ))}
        </RadioGroup>
        <div role="group" aria-label="Goes with it" className={styles.group}>
          <p className={styles.label}>Goes with it</p>
          {parts.map(({ href, name, icon, about, isIn }, at) => (
            <Checkbox
              key={href}
              aria-label={name}
              aria-describedby={`${id}-${at}`}
              isSelected={isIn}
              onChange={(isSelected) => onIn(href, isSelected)}
              className={styles.choice}
            >
              <span aria-hidden className={styles.check}>
                <Icon name="check" />
              </span>
              <span>
                <span className={styles.what}>
                  {icon}
                  <span className={styles.name}>{name}</span>
                </span>
                <span id={`${id}-${at}`} className={styles.about}>
                  {about}
                </span>
              </span>
            </Checkbox>
          ))}
          <p className={styles.hint} data-alone={parts.length === 0 || undefined}>
            {parts.length > 0
              ? 'Whoever gets the copy sees these as they are now. It does not change with them.'
              : 'This document shows nothing else of Strander, so only its text goes.'}
          </p>
        </div>
      </div>
      <footer className={styles.footer}>
        {isRefused && (
          <Banner title="No copy can be made of this document">
            Its text takes too long to read. Make it shorter, then try again.
          </Banner>
        )}
        {error && <Banner title="The copy was not saved">{errorWords(error)}</Banner>}
        <Buttons>
          <Button onPress={onClose}>Cancel</Button>
          <Button isAnswer kind="primary" type="submit" isPending={isPending} isDisabled={isWaiting || isRefused}>
            {actionWords(format, isPending, error !== null)}
          </Button>
        </Buttons>
      </footer>
    </form>
  )
}
