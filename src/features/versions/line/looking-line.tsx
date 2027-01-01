import type { FC } from 'react'

import { Button, IconButton, Menu, MenuItem, Switch } from '@components/controls'
import type { Version } from '@ipc/types/version'
import { authorOf, type Beside, type Looking, versionName } from '@records/version'
import { nearMoment } from '@records/words'
import { besideWords } from '../beside-words'
import styles from './line.module.css'

export interface LookingLineProps {
  readonly versions: readonly Version[]
  readonly looking: Looking
  readonly now: Date
  readonly isBusy: boolean
  readonly onLook: (looking: Looking) => void
  readonly onGoBack: () => void
  readonly onClose: () => void
}

const ways = [
  { id: 'text', name: 'In the text' },
  { id: 'sides', name: 'Side by side' }
] as const

/** Stands above a version of a document: which one it is, what it is compared with, and what can be done with it. */
export const LookingLine: FC<LookingLineProps> = ({ versions, looking, now, isBusy, onLook, onGoBack, onClose }) => {
  const { number, beside, areSides } = looking
  const version = versions.find((version) => version.number === number)
  const isLast = versions[0]?.number === number
  const all: Beside[] = ['nothing', 'now', ...versions.map(({ number }) => number).filter((other) => other !== number)]
  return (
    <div role="toolbar" aria-label={versionName(number)} className={styles.line}>
      <p className={styles.words}>
        <strong className={styles.name}>{versionName(number)}</strong>
        {version && <span className={styles.about}>{`${authorOf(version)}, ${nearMoment(version.at, now)}`}</span>}
      </p>
      <Menu
        label="Compare with"
        trigger={
          <Button kind="quiet" icon="expand">
            {besideWords(beside)}
          </Button>
        }
      >
        {all.map((one) => (
          <MenuItem
            key={one}
            name={typeof one === 'number' ? versionName(one) : one === 'now' ? 'What it says now' : 'Nothing'}
            isCurrent={one === beside}
            onAction={() => onLook({ ...looking, beside: one })}
          />
        ))}
      </Menu>
      {beside !== 'nothing' && (
        <Switch
          label="How the changes are shown"
          choices={ways}
          chosen={areSides ? 'sides' : 'text'}
          onChoose={(way) => onLook({ ...looking, areSides: way === 'sides' })}
        />
      )}
      {!isLast && version && (
        <Button icon="undo" isDisabled={isBusy} onPress={onGoBack}>
          Go back to this
        </Button>
      )}
      <IconButton icon="close" label="Close the version" onPress={onClose} />
    </div>
  )
}
