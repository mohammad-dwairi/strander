import { type FC, useState } from 'react'
import { Button, Checkbox, Dialog, DialogTrigger, Popover } from 'react-aria-components'

import { Icon } from '@components/controls'
import { findStyles as finding } from '@components/lists'
import styles from './ticket-properties.module.css'

/** The most labels that the core takes, and the most signs of one. */
const MOST_LABELS = 20

const MOST_LABEL = 40

interface LabelPickerProps {
  readonly labels: readonly string[]
  readonly known: readonly string[]
  readonly onChange: (labels: readonly string[]) => void
}

/** The labels of a ticket: the ones that the tracker knows are ticked, and Return makes a new one of what is typed. */
export const LabelPicker: FC<LabelPickerProps> = ({ labels, known, onChange }) => {
  const [typed, setTyped] = useState('')
  const words = typed.trim().toLowerCase()
  const shown = known.filter((label) => label.toLowerCase().includes(words))
  const add = () => {
    if (!words) {
      return
    }
    // One that differs in case alone would be a second one of the same.
    const label = known.find((label) => label.toLowerCase() === words) ?? typed.trim()
    setTyped('')
    if (!labels.includes(label) && labels.length < MOST_LABELS) {
      onChange([...labels, label])
    }
  }
  return (
    <DialogTrigger
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          setTyped('')
        }
      }}
    >
      <Button aria-label="Labels" className={styles.value}>
        {labels.length === 0 ? (
          'None'
        ) : (
          <span className={styles.chips}>
            {labels.map((label) => (
              <span key={label} className={styles.chip}>
                {label}
              </span>
            ))}
          </span>
        )}
      </Button>
      <Popover className={finding.popover} placement="bottom start">
        <Dialog aria-label="Labels" className={finding.picker}>
          <input
            aria-label="Find or add a label"
            placeholder="Find or add a label"
            autoFocus
            value={typed}
            maxLength={MOST_LABEL}
            className={finding.find}
            onChange={({ target }) => setTyped(target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
                return
              }
              event.preventDefault()
              add()
            }}
          />
          <div className={finding.menu}>
            {shown.map((label) => {
              const isOn = labels.includes(label)
              return (
                <Checkbox
                  key={label}
                  className={styles.label}
                  isSelected={isOn}
                  isDisabled={!isOn && labels.length >= MOST_LABELS}
                  onChange={(isOn) => onChange(isOn ? [...labels, label] : labels.filter((other) => other !== label))}
                >
                  <span className={styles.tick}>{isOn && <Icon name="check" />}</span>
                  <span className={styles.cut}>{label}</span>
                </Checkbox>
              )
            })}
            {words && !known.some((label) => label.toLowerCase() === words) && (
              <Button className={styles.label} onPress={add}>
                <Icon name="plus" />
                <span className={styles.cut}>Add “{typed.trim()}”</span>
              </Button>
            )}
            {!words && known.length === 0 && <p className={finding.nothing}>Type the first label.</p>}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
