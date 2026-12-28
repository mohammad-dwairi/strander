import type { FC } from 'react'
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
  readonly onSave: () => void
  readonly onClose: () => void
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
  onSave,
  onClose
}) => (
  <form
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
      {parts.length > 0 && (
        <div role="group" aria-label="Goes with it" className={styles.group}>
          <p className={styles.label}>Goes with it</p>
          {parts.map(({ href, name, isIn }) => (
            <Checkbox
              key={href}
              isSelected={isIn}
              onChange={(isSelected) => onIn(href, isSelected)}
              className={styles.choice}
            >
              <span aria-hidden className={styles.check}>
                <Icon name="check" />
              </span>
              <span className={styles.name}>{name}</span>
            </Checkbox>
          ))}
          <p className={styles.hint}>Whoever gets the copy sees these as they are now. It does not change with them.</p>
        </div>
      )}
      {error && <Banner>{errorWords(error)}</Banner>}
    </div>
    <footer className={styles.footer}>
      <Buttons>
        <Button onPress={onClose}>Cancel</Button>
        <Button kind="primary" type="submit" isPending={isPending} isDisabled={isWaiting}>
          {formats[format].action}
        </Button>
      </Buttons>
    </footer>
  </form>
)
